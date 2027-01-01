#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MİRASIN İZİNDE — Sivas Kültürel Miras Atlası
Yeniden Kullanılabilir DOCX Literatür İçe Aktarma ve Gerçek Türkçe MP3 Ses Üretim Aracı

Kullanım:
  python scripts/import_eser_docx.py "C:/.../01_Divrigi_Ulu_Cami_.docx"
  python scripts/import_eser_docx.py "C:/.../01_Divrigi_Ulu_Cami_.docx" --force-audio
  python scripts/import_eser_docx.py "C:/.../02_Cifte_Minareli_Medrese.docx" --skip-audio
"""

import argparse
import asyncio
import datetime
import hashlib
import json
import os
import re
import shutil
import sys
import unicodedata
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

# ----------------------------------------------------------------------------
# Sabit Yollar
# ----------------------------------------------------------------------------
REPO_ROOT = Path(r"c:\Users\my pc\Desktop\Antgravity Rotalı Fenci")
PROJ_ROOT = REPO_ROOT / "projeler" / "projem-1"
MIRROR_ROOT = REPO_ROOT / "Web Sitem" / "projeler" / "projem-1"
MONUMENTS_JS = PROJ_ROOT / "js" / "sivas-monuments-data.js"
DATA_JSON = PROJ_ROOT / "data" / "eserler-icerik.json"
REPORT_JSON = PROJ_ROOT / "data" / "icerik-ilerleme-raporu.json"
CONTENT_JS = PROJ_ROOT / "js" / "eserler-icerik-data.js"
AUDIO_BASE = PROJ_ROOT / "assets" / "audio" / "eserler"

TTS_VOICE = "tr-TR-AhmetNeural"
TTS_RATE = "-6%"  # ~115-125 kelime/dk doğal müze rehberi hızı
TTS_PITCH = "-2Hz"

NS = {
    "w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}

# 5. Sınıf Etkileşimli Kavram Sözlüğü (tek kaynak)
GLOSSARY = {
    "darüşşifa": "Geçmişte hastaların tedavi edildiği sağlık yapısı.",
    "şifahane": "Hastaların tedavi edildiği tarihî hastane yapısı.",
    "külliye": "Birbirini tamamlayan farklı yapıların bir arada bulunduğu yapılar topluluğu.",
    "taç kapı": "Tarihî yapıların genellikle süslemelerle dikkat çeken anıtsal giriş kapısı.",
    "tonoz": "Bir mekânın üzerini örten, kemer biçimindeki yapı bölümü.",
    "kitabe": "Bir yapı hakkında bilgi veren tarihî yazı.",
    "eyvan": "Bir yüzü avluya veya orta mekâna açık, üstü tonozla örtülü tarihî bölüm.",
    "sahın": "Cami içinde sütun sıralarıyla ayrılan uzun bölümlerden her biri.",
    "mihrap": "Camide kıble yönünü gösteren, duvar içindeki girintili bölüm.",
    "minber": "Camilerde hutbe okunmak için yapılan merdivenli tarihî bölüm.",
    "kesme taş": "Düzgün ölçülerde kesilip yontularak hazırlanmış dayanıklı yapı taşı.",
    "selçuklu sülüsü": "Tarihî yapılarda ve yazmalarda kullanılan süslü bir Arapça yazı türü.",
    "restorasyon": "Tarihî bir yapının aslına uygun biçimde bilimsel olarak onarılması.",
    "tescil": "Tarihî bir eserin resmî kurumlar tarafından koruma altına alınması.",
    "hadis": "Hz. Muhammed'in söz, davranış ve onaylarını aktaran metinler.",
    "unesco dünya miras listesi": "Tüm insanlık için ortak değer taşıyan doğal ve kültürel alanların uluslararası listesi.",
}

# ----------------------------------------------------------------------------
# 1. Yardımcı Fonksiyonlar
# ----------------------------------------------------------------------------
def norm_tr(text: str) -> str:
    if not text:
        return ""
    s = text.replace("İ", "i").replace("I", "ı").lower()
    s = (
        s.replace("ı", "i")
        .replace("ğ", "g")
        .replace("ü", "u")
        .replace("ş", "s")
        .replace("ö", "o")
        .replace("ç", "c")
        .replace("â", "a")
        .replace("î", "i")
        .replace("û", "u")
    )
    s = unicodedata.normalize("NFKD", s)
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    s = re.sub(r"[^a-z0-9\s]+", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    # Yazım normalleştirmesi: camii -> cami, ulucami -> ulu cami
    s = re.sub(r"\bulucamii\b", "ulu cami", s)
    s = re.sub(r"\bulucami\b", "ulu cami", s)
    s = re.sub(r"\bcamii\b", "cami", s)
    s = re.sub(r"\bcamisi\b", "cami", s)
    return s


def slugify_file(text: str) -> str:
    s = norm_tr(text).replace(" ", "_")
    return re.sub(r"_+", "_", s).strip("_")


def sha256_text(text: str) -> str:
    return hashlib.sha256((text or "").encode("utf-8")).hexdigest()


def load_active_monuments():
    raw = MONUMENTS_JS.read_text(encoding="utf-8")
    m = re.search(r"window\.SIVAS_ALL_MONUMENTS\s*=\s*(\[.*?\]);", raw, re.S)
    if not m:
        raise RuntimeError("sivas-monuments-data.js içinde SIVAS_ALL_MONUMENTS bulunamadı!")
    all_mons = json.loads(m.group(1))
    return [x for x in all_mons if x.get("isActive", True) is not False]


def match_monument(doc_title: str, active_mons: list):
    clean = re.sub(r"^\d+[\.\-\s]+", "", doc_title).strip()
    n_doc = norm_tr(clean)
    best = None
    best_score = 0
    for m in active_mons:
        candidates = [m.get("name", "")] + list(m.get("altNames") or [])
        for cand in candidates:
            n_c = norm_tr(cand)
            if not n_c:
                continue
            if n_doc == n_c:
                return m, "EXACT", 100
            # Kelime kesişimi
            w_doc = set(n_doc.split())
            w_c = set(n_c.split())
            if not w_doc or not w_c:
                continue
            inter = len(w_doc & w_c)
            union = len(w_doc | w_c)
            score = int(round((inter / union) * 100))
            if n_c in n_doc or n_doc in n_c:
                score = max(score, 86)
            if score > best_score:
                best_score = score
                best = m
    if best and best_score >= 72:
        return best, "FUZZY_HIGH", best_score
    return None, "REVIEW_REQUIRED", best_score


# ----------------------------------------------------------------------------
# 2. DOCX XML & Hyperlink Ayrıştırıcısı
# ----------------------------------------------------------------------------
def extract_para_text_and_links(p_el, rel_map):
    parts = []
    links = []
    for child in p_el:
        tag = child.tag.split("}")[-1]
        if tag == "r":
            for t in child.findall(".//w:t", NS):
                parts.append(t.text or "")
            if child.find(".//w:br", NS) is not None:
                parts.append("\n")
        elif tag == "hyperlink":
            rid = child.attrib.get("{" + NS["r"] + "}id", "")
            anchor = child.attrib.get("{" + NS["w"] + "}anchor", "")
            url = rel_map.get(rid, "")
            if anchor and not url:
                url = f"#{anchor}"
            htxt = "".join(t.text or "" for t in child.findall(".//w:t", NS)).strip()
            parts.append(htxt)
            if url:
                links.append({"text": htxt, "url": url, "relId": rid})
    full_text = re.sub(r"[ \t]+", " ", "".join(parts)).strip()
    return full_text, links


def parse_docx(docx_path: Path):
    with zipfile.ZipFile(docx_path) as z:
        rel_map = {}
        rels_name = "word/_rels/document.xml.rels"
        if rels_name in z.namelist():
            rels_xml = ET.fromstring(z.read(rels_name))
            for r in rels_xml:
                if "hyperlink" in r.attrib.get("Type", "") and "Target" in r.attrib:
                    rel_map[r.attrib["Id"]] = r.attrib["Target"]

        doc_xml = ET.fromstring(z.read("word/document.xml"))
        body = doc_xml.find("w:body", NS)
        if body is None:
            raise RuntimeError("DOCX word/document.xml içinde w:body bulunamadı!")

        paragraphs = []
        tables = []
        all_hyperlinks = []

        for el in body:
            tag = el.tag.split("}")[-1]
            if tag == "p":
                txt, links = extract_para_text_and_links(el, rel_map)
                if txt or links:
                    paragraphs.append({"text": txt, "links": links})
                    all_hyperlinks.extend(links)
            elif tag == "tbl":
                tbl_rows = []
                for tr in el.findall("./w:tr", NS):
                    cells = []
                    for tc in tr.findall("./w:tc", NS):
                        c_texts = []
                        c_links = []
                        for cp in tc.findall("./w:p", NS):
                            pt, pl = extract_para_text_and_links(cp, rel_map)
                            if pt:
                                c_texts.append(pt)
                            c_links.extend(pl)
                        cells.append({"text": "\n".join(c_texts).strip(), "links": c_links})
                        all_hyperlinks.extend(c_links)
                    if any(c["text"] for c in cells):
                        tbl_rows.append(cells)
                if tbl_rows:
                    tables.append(tbl_rows)

    # Başlık ve bölümleri ayır (01. .. 13.)
    doc_title = paragraphs[0]["text"] if paragraphs else docx_path.stem
    sections = {}
    current_sec = None
    in_control_note = False
    control_notes = []

    sec_re = re.compile(r"^(\d{2})\.\s+(.+)$")
    src_entry_re = re.compile(r"^(\d+)\.\s+(.+)$")

    for p in paragraphs[1:]:
        txt = p["text"].strip()
        if not txt:
            continue
        if norm_tr(txt) in ("kaynak kontrol notu", "kaynak kontrol notlari"):
            in_control_note = True
            current_sec = "kontrol"
            continue
        if norm_tr(txt).startswith("kriter kaynak eslestirmesi"):
            current_sec = "tables_header"
            in_control_note = False
            continue
        if in_control_note:
            control_notes.append({"text": txt, "links": p["links"]})
            continue
        m = sec_re.match(txt)
        is_heading_like = bool(m) and len(txt) <= 80 and not txt.endswith(".") and current_sec != "13" and 1 <= int(m.group(1)) <= 13
        if is_heading_like:
            num = m.group(1)
            sections[num] = {"num": num, "title": m.group(2).strip(), "paragraphs": []}
            current_sec = num
            continue
        if current_sec and current_sec in sections:
            sections[current_sec]["paragraphs"].append(p)

    # 13. Kaynakça ayrıştırma
    sources = []
    sec13 = sections.get("13", {"paragraphs": []})
    pending_src = None
    for p in sec13["paragraphs"]:
        txt = p["text"].strip()
        if txt.startswith("Kaynakların tam künyeleri"):
            continue
        m = src_entry_re.match(txt)
        if m:
            if pending_src:
                sources.append(pending_src)
            src_no = int(m.group(1))
            citation = m.group(2).strip()
            # Yazar ve yıl çıkarımı
            ym = re.search(r"\((\d{4}|t\.y\.)\)", citation)
            year = ym.group(1) if ym else ""
            author = citation.split("(")[0].strip().rstrip(".") if "(" in citation else ""
            pending_src = {
                "kaynakNo": src_no,
                "kunye": citation,
                "yazar": author,
                "yil": year,
                "url": "",
                "pdfUrl": "",
                "not": "",
                "baglantilar": [],
                "dogrulamaDurumu": "belgede_mevcut_yeniden_dogrulanmadi",
            }
            for lk in p["links"]:
                pending_src["baglantilar"].append(lk)
                if "pdf" in lk["text"].lower() or "download" in lk["url"].lower():
                    pending_src["pdfUrl"] = lk["url"]
                elif not pending_src["url"]:
                    pending_src["url"] = lk["url"]
        elif pending_src:
            for lk in p["links"]:
                pending_src["baglantilar"].append(lk)
                if "pdf" in lk["text"].lower() or "download" in lk["url"].lower():
                    pending_src["pdfUrl"] = lk["url"]
                elif not pending_src["url"]:
                    pending_src["url"] = lk["url"]
            if "•" in txt:
                pending_src["not"] = txt.split("•", 1)[1].strip()
    if pending_src:
        sources.append(pending_src)

    # 3 Kriter-Kaynak Eşleştirme Tablosunu birleştir (başlık tekrarını at, boş ilk hücreyi devral!)
    mappings = []
    last_head = ""
    for ti, tbl in enumerate(tables):
        for ri, row in enumerate(tbl):
            if len(row) < 3:
                continue
            c0 = row[0]["text"].strip()
            c1 = row[1]["text"].strip()
            c2_text = row[2]["text"].strip()
            c2_links = row[2]["links"]
            # Başlık satırı atla
            if norm_tr(c0) in ("ana baslik", "kriter") and "kaynak" in norm_tr(c2_text):
                continue
            if c0:
                last_head = c0
            head = c0 or last_head

            # Her kaynak satırını ayrı eşleştirme olarak da kaydet
            src_refs = []
            # Kaynak N · <bölüm/sayfa>\nBul: <ifade>
            raw_lines = [ln.strip() for ln in c2_text.splitlines() if ln.strip()]
            link_idx = 0
            cur_ref = None
            for ln in raw_lines:
                km = re.match(r"Kaynak\s+(\d+)\s*[·•\-]\s*(.+?)(?:Bul:\s*(.+))?$", ln)
                if km:
                    if cur_ref:
                        src_refs.append(cur_ref)
                    s_no = int(km.group(1))
                    detail = (km.group(2) or "").strip()
                    bul_inline = (km.group(3) or "").strip()
                    # PDF sayfa no ve basılı sayfa no
                    pm = re.search(r"PDF\s*(\d+)", detail, re.I)
                    sm = re.search(r"\bs\.\s*([0-9\-–]+)", detail)
                    lk_obj = c2_links[link_idx] if link_idx < len(c2_links) else None
                    if lk_obj:
                        link_idx += 1
                    cur_ref = {
                        "kaynakNo": s_no,
                        "bolumSayfa": detail.replace("Bul:", "").strip(),
                        "sayfaNo": sm.group(1) if sm else "",
                        "pdfSayfaNo": pm.group(1) if pm else "",
                        "aramaIfadesi": bul_inline,
                        "url": lk_obj["url"] if lk_obj else "",
                        "linkText": lk_obj["text"] if lk_obj else "",
                    }
                elif ln.startswith("Bul:") and cur_ref:
                    cur_ref["aramaIfadesi"] = ln.replace("Bul:", "", 1).strip()
            if cur_ref:
                src_refs.append(cur_ref)

            # Eşleşmeyen ekstra bağlantıları ekle
            while link_idx < len(c2_links):
                lk = c2_links[link_idx]
                link_idx += 1
                if src_refs:
                    src_refs[-1].setdefault("ekBaglantilar", []).append(lk)

            mappings.append({
                "tabloNo": ti + 1,
                "anaBaslik": head,
                "bilgi": c1,
                "kaynakMetni": c2_text,
                "kaynakReferanslari": src_refs,
                "baglantilar": c2_links,
            })

    # Desteklenen bilgileri kaynaklara ters-indeksle
    by_src = {s["kaynakNo"]: [] for s in sources}
    for mp in mappings:
        for ref in mp["kaynakReferanslari"]:
            sn = ref["kaynakNo"]
            if sn in by_src:
                by_src[sn].append({
                    "anaBaslik": mp["anaBaslik"],
                    "bilgi": mp["bilgi"],
                    "bolumSayfa": ref["bolumSayfa"],
                    "aramaIfadesi": ref["aramaIfadesi"],
                    "url": ref["url"],
                })
    for s in sources:
        s["destekledigiBilgiler"] = by_src.get(s["kaynakNo"], [])

    unique_urls = sorted({h["url"] for h in all_hyperlinks if h.get("url")})

    return {
        "fileName": docx_path.name,
        "docTitle": doc_title,
        "sections": sections,
        "sources": sources,
        "tablesCount": len(tables),
        "mappings": mappings,
        "controlNotes": control_notes,
        "allHyperlinks": all_hyperlinks,
        "uniqueUrls": unique_urls,
    }


# ----------------------------------------------------------------------------
# 3. Küratörlü Pedagojik Profiller (01 Divriği Ulu Cami ve Darüşşifası)
# ----------------------------------------------------------------------------
def build_curated_profile(mon_id: str, parsed: dict):
    sec = lambda n: "\n\n".join(p["text"] for p in parsed["sections"].get(n, {}).get("paragraphs", []))

    if mon_id == "divrigi-ulu-camii":
        return {
            "alternatifAdlar": ["Divriği Mucizesi", "Anadolu'nun Elhamrası"],
            "il": "Sivas",
            "ilce": "Divriği",
            "donem": "13. yüzyılın ilk yarısı",
            "beylik": "Mengücek Beyliği (Anadolu Selçuklu Devleti'ne bağlı)",
            "yapimTarihi": "13. yüzyılın ilk yarısı",
            "alternatifYapimTarihleri": [
                "1228 (caminin tamamlandığı görüşü — Kaynak 3)",
                "1229 (626 Hicri — Kaynak 5)",
                "1228–1243 (külliye yapım aralığı görüşü — Kaynak 6)",
            ],
            "yaptiranlar": [
                {"rol": "Cami", "ad": "Ahmed Şah"},
                {"rol": "Darüşşifa", "ad": "Turan Melek"},
                {"rol": "Vakıf (farklı kaynak görüşü)", "ad": "Fatma Hatun"},
            ],
            "mimarlar": ["Ahlatlı Muğis oğlu Hürrem Şah"],
            "ustalar": [
                {"rol": "Taş ustası", "ad": "Ahlatlı Nakkaş Ahmet"},
                {"rol": "Ahşap / minber ustası", "ad": "Tiflisli İbrahim oğlu Ahmet (Tiflisli Ahmed)"},
                {"rol": "Yazı ustası (Hattat)", "ad": "Hattat Mehmed"},
            ],
            "kimlikKarti": {
                "tamAd": "Divriği Ulu Cami ve Darüşşifası",
                "alternatifAdlar": ["Divriği Mucizesi", "Anadolu'nun Elhamrası"],
                "eserTuru": "Külliye (Cami, Darüşşifa ve Türbe)",
                "donem": "13. yüzyılın ilk yarısı",
                "beylik": "Mengücek Beyliği (Anadolu Selçuklu Devleti'ne bağlı)",
                "yapimTarihiGorusleri": "1228, 1229 veya 1228–1243 (kaynaklarda farklı görüşler yer alır)",
                "yaptiranlar": "Cami: Ahmed Şah • Darüşşifa: Turan Melek (bazı araştırmalarda vakfı kuran Fatma Hatun)",
                "mimar": "Ahlatlı Muğis oğlu Hürrem Şah",
                "ustalar": "Taş: Ahlatlı Nakkaş Ahmet • Ahşap: Tiflisli İbrahim oğlu Ahmet • Yazı: Hattat Mehmed",
                "ozgunMetin": sec("01"),
            },
            "konumBilgileri": {
                "il": "Sivas",
                "ilce": "Divriği",
                "mahalle": None,
                "acikAdres": None,
                "ozgunMetin": sec("02"),
            },
            "yapilisAmaci": {
                "ilkAmac": "Cami ibadet, darüşşifa ise hastane olarak inşa edilmiştir.",
                "gecmisKullanimlar": [
                    "Darüşşifa geçmişte hastane olarak kullanılmıştır.",
                    "Cami, koruma altına alınmadan önce Divriği halkının değerli eşyalarını sakladığı bir yer olarak da kullanılmıştır.",
                    "Araştırmalarda külliyede geçmişte aşhane, konuk evi, mahkeme, namazgâh, kuyu ve sebil gibi bölümlerin bulunduğu belirtilmiştir.",
                ],
                "ozgunMetin": sec("03"),
            },
            "mimariOzellikler": {
                "plan": "Kuzey-güney yönünde dikdörtgen planlı",
                "bolumler": "Kuzeyde cami, güneyde darüşşifa, doğu tarafında iki bölüm arasında türbe",
                "katSayisi": "Darüşşifa iki katlı",
                "tackapiSayisi": 4,
                "tackapilar": [
                    "Cami Kuzey Taç Kapısı",
                    "Cami Batı Taç Kapısı",
                    "Darüşşifa Taç Kapısı",
                    "Şah Mahfili Taç Kapısı",
                ],
                "camiIcMekan": "Büyük sütunlarla 25 bölüme ayrılmış, mihrap yönüne uzanan 5 uzun bölüm (sahın)",
                "darussifaIcMekan": "Ortadaki açıklığın çevresinde 4 sütun, 3 eyvan, giriş bölümü ve köşe odaları",
                "disCephe": "Dış görünümü sade tutulmuş; dört taç kapı farklı süslemelerle bezenmiştir.",
                "ustOrtu": "Birbirinden farklı taş tonozlar",
                "ozgunMetin": sec("04"),
            },
            "yapimMalzemeleri": {
                "malzemeler": ["Kesme taş"],
                "teknikler": ["Taş tonoz yapım tekniği"],
                "ozgunMetin": sec("05"),
            },
            "sanatsalOzellikler": {
                "ozet": "Taç kapılarda farklı taş süslemeleri; minberde geometrik şekiller, motifler ve yazılar; Batı kapısı girişinde çift başlı kartal ve pençesini kaldırmış şahin figürü.",
                "yorumNotu": "Bir araştırmada çift başlı kartal devletin simgesi, şahin figürü ise beyliğin adaletle ilgili tutumuyla ilişkilendirilmiştir (kesin tarihsel bilgi değil, araştırmacı yorumudur).",
                "ozgunMetin": sec("06"),
            },
            "kitabeler": {
                "bulunduguBolum": "Caminin minberi",
                "kitabeSayisi": 3,
                "ayetSayisi": 10,
                "hadisSayisi": 24,
                "toplamMetinSayisi": 37,
                "yaziDili": "Arapça",
                "yaziTuru": "Selçuklu sülüsü",
                "yazan": "Hattat Mehmed",
                "minberUstasi": "Tiflisli Ahmed",
                "orijinalMetin": None,
                "turkceAnlami": None,
                "not": "Belgede minber dışındaki kitabelerin tam metni ve Türkçe çevirisi yer almamaktadır; bu nedenle uydurulmamıştır.",
                "ozgunMetin": sec("07"),
            },
            "tarihselOlaylar": {
                "kisiler": ["Ahlatlı Nakkaş Ahmet (taş ustası)", "Tiflisli İbrahim oğlu Ahmet (ahşap ustası)", "Hattat Mehmed (yazı ustası)", "Mimar Sinan"],
                "olaylar": ["Kanuni Sultan Süleyman döneminde sütunların ve kemerlerin Mimar Sinan'a tamir ettirildiği belirtilmiştir."],
                "ozgunMetin": sec("08"),
            },
            "kulturelOnemi": {
                "ozgunMetin": sec("09"),
            },
            "restorasyonlar": {
                "yenidenAcilisTarihi": "6 Mayıs 2024",
                "gunumuzeUlasmayan": "Araştırmalarda külliyenin bazı bölümlerinin günümüze ulaşmadığı belirtilmiştir.",
                "ozgunMetin": sec("10"),
            },
            "korumaStatusu": {
                "unescoYili": 1985,
                "unescoKayitNo": "358",
                "unescoDurumu": "UNESCO Dünya Miras Listesi (kültürel varlık)",
                "tescilTarihi": "10 Haziran 1989",
                "tescilKararNo": "435",
                "riskler": ["Hava koşulları", "Nem", "Tuz", "Su tahliyesiyle ilgili sorunlar"],
                "ozgunMetin": sec("11"),
            },
            "ozgunOzellikler": {
                "ozgunMetin": sec("12"),
                "golgeNotu": "Bazı araştırmalarda yılın belirli dönemlerinde gün ışığının etkisiyle kapılarda namaz kılan insanlara benzeyen gölgelerin oluştuğu gözlem olarak belirtilmiştir (özellikle tasarlandığı kesin bilgi değildir).",
            },
            # 2. Öğrenci İçeriği (5. Sınıf, 6 Ana Başlık!)
            "ogrenciIcerigi": {
                "bolum1_taniyalim": {
                    "baslik": "Eseri Tanıyalım",
                    "metin": "Divriği Ulu Cami ve Darüşşifası, Sivas'ın Divriği ilçesinde yer alır. On üçüncü yüzyılın ilk yarısında Mengücek Beyliği döneminde inşa edilmiştir. Cami, darüşşifa ve türbeden oluşan bu külliye, sanat tarihçileri tarafından 'Divriği Mucizesi' olarak da anılır. Camiyi Ahmed Şah, darüşşifayı Turan Melek yaptırmış; mimarlığını Ahlatlı Muğis oğlu Hürrem Şah üstlenmiştir.",
                    "tarihNotu": "13. yüzyılın ilk yarısında inşa edilmiştir.",
                },
                "bolum2_mimari": {
                    "baslik": "Mimarisini Keşfedelim",
                    "metin": "Kesme taştan yapılan yapı, dışarıdan sade görünür. Ancak dört taç kapısı birbirinden farklı ve çok ince taş süslemeleriyle dikkat çeker. Cami içinde 25 bölüm ve birbirinden farklı taş tonozlar vardır. Batı kapısında çift başlı kartal ve şahin figürü bulunur. Minberde ise Selçuklu sülüsü ile yazılmış 37 Arapça metin yer alır.",
                },
                "bolum3_gecmis": {
                    "baslik": "Geçmişe Yolculuk",
                    "metin": "Yapının taş, ahşap ve yazı işçiliğinde Ahlatlı Nakkaş Ahmet, Tiflisli İbrahim oğlu Ahmet ve Hattat Mehmed görev almıştır. Kanuni Sultan Süleyman döneminde sütunların ve kemerlerin Mimar Sinan'a tamir ettirildiği belirtilir. Zamanla bazı bölümleri günümüze ulaşmayan yapı, restorasyon çalışmalarının ardından 6 Mayıs 2024 tarihinde yeniden ziyarete açılmıştır.",
                },
                "bolum4_biliyorMuydun": {
                    "baslik": "Bunları Biliyor musun?",
                    "maddeler": [
                        "Yapının üst örtüsündeki taş tonozlar birbirinden farklı biçimlerde yapılmıştır ve Anadolu'daki erken örnekler arasında gösterilir.",
                        "Cami, geçmişte koruma altına alınmadan önce Divriği halkının değerli eşyalarını güvenle sakladığı bir yer olarak da kullanılmıştır.",
                        "Bazı araştırmalarda yılın belirli dönemlerinde güneş ışığıyla kapılarda namaz kılan insanlara benzeyen gölgelerin oluştuğu belirtilmiştir.",
                    ],
                },
                "bolum5_koruyalim": {
                    "baslik": "Mirasımızı Koruyalım",
                    "metin": "Bu eşsiz külliye 1985 yılında UNESCO Dünya Miras Listesi'ne alınmış ve 10 Haziran 1989'da 435 sayılı kararla tescil edilmiştir. UNESCO değerlendirmesinde hava koşulları, nem, tuz ve su tahliyesi sorunlarının taş süslemelere zarar verebildiği belirtilmiştir. Taşlara dokunmadan ve zarar vermeden inceleyerek bu mirası geleceğe taşıyabiliriz.",
                },
            },
            # 3. Hızlı Keşif İçeriği (20–30 kelime!)
            "kisaTanitim": "Sivas Divriği'de 13. yüzyılın ilk yarısında yapılan bu külliye; cami, darüşşifa ve türbeden oluşur. Birbirinden farklı dört taç kapısı ve taş tonozlarıyla UNESCO Dünya Mirası'ndadır.",
            "hizliKesif": {
                "tanitim": "Sivas Divriği'de 13. yüzyılın ilk yarısında yapılan bu külliye; cami, darüşşifa ve türbeden oluşur. Dört farklı taç kapısı ve taş tonozlarıyla UNESCO listesindedir.",
                "ucOzellik": [
                    "Cami, darüşşifa (hastane) ve türbeden oluşan Mengücek Beyliği külliyesi",
                    "Dışarıdan sade, dört taç kapısında birbirinden farklı taş işçiliği",
                    "1985 yılında UNESCO Dünya Miras Listesi'ne alınan eşsiz taş tonozlar",
                ],
                "ilgincBilgi": "Caminin minberinde Selçuklu sülüsü ile yazılmış 3 kitabe, 10 ayet ve 24 hadisten oluşan toplam 37 Arapça metin bulunur.",
                "gozlemGorevi": "Yapının giriş kapılarını incele: Dış duvarların sadeliği ile kapıların yoğun süslemeleri arasında nasıl bir fark görüyorsun?",
                "korumaMesaji": "Bu taş süslemeler yüzlerce yıl önce büyük emekle işlendi; nem ve tuz gibi etkilerin yanında dikkatsiz dokunuşlardan da korumalıyız.",
            },
            "dikkatCekiciBilgiler": [
                "Taş tonozlarının her biri farklı biçimlerde yapılmıştır ve Anadolu'daki erken örnekler arasındadır.",
                "Caminin içinde büyük sütunlarla ayrılan 25 bölüm ve 5 uzun sahın vardır.",
                "Araştırmalarda yılın belirli dönemlerinde gün ışığıyla kapılarda namaz kılan insanlara benzeyen gölgelerin oluştuğu belirtilmiştir.",
                "Caminin minberinde toplam 37 Arapça metin (3 kitabe, 10 ayet, 24 hadis) bulunur.",
            ],
            "kulturelMirasMesajlari": [
                "Divriği Ulu Cami ve Darüşşifası'nın ince taş süslemeleri nem, tuz ve hava koşullarına karşı hassastır; onlara dokunmadan ve yaslanmadan incelemek korumaya katkı sağlar.",
                "Geçmişte hem ibadet hem de şifa için kurulan bu külliye, 1985'ten beri tüm insanlığın ortak mirası olarak UNESCO listesinde yer alıyor.",
                "Su tahliyesi ve çevresel etkenlere karşı bilinçli ziyaretçi davranışı, bu 13. yüzyıl şaheserinin yüzlerce yıl daha ayakta kalmasına yardımcı olur.",
            ],
            "gozlemGorevleri": [
                {
                    "id": "divrigi-gozlem-1",
                    "tur": "Gözlem yapma",
                    "baslik": "Dış Duvarlar ve Taç Kapıları Karşılaştır",
                    "gorev": "Yapının sade dış duvarları ile anıtsal giriş kapılarını karşılaştır. Hangi bölümlerde daha yoğun hareket ve süsleme görüyorsun?",
                    "modeldeGorulebilir": True,
                },
                {
                    "id": "divrigi-gozlem-2",
                    "tur": "Mimari ayrıntı bulma",
                    "baslik": "İkiz Külahları ve Çatı Sistemini Bul",
                    "gorev": "3B modeli yukarıdan döndürerek iki taş külahı ve kuzeybatı köşesindeki minareyi bul. Hangi külah daha büyüktür?",
                    "modeldeGorulebilir": True,
                },
                {
                    "id": "divrigi-gozlem-3",
                    "tur": "Kültürel mirası koruma",
                    "baslik": "Taş Süslemeleri Nasıl Koruruz?",
                    "gorev": "UNESCO'nun da uyardığı hava, nem ve tuz etkilerine ek olarak, biz ziyaretçiler bu yapıyı gelecek nesillere ulaştırmak için neler yapabiliriz?",
                    "modeldeGorulebilir": True,
                },
            ],
            "kesifEtkinlikleri": [
                "Giriş kapısının kemerini ve çevresini inceleyip geometrik biçimleri say.",
                "Kuzey, batı ve doğu cephelerini dolaşarak 3B modeldeki 3 ana taç kapıyı ve pencereleri bul.",
                "Mirasımızı Koruyalım bölümündeki 4 çevresel riskten ikisini defterine not et.",
            ],
            # Tartışmalı 1228/1229/1243 ve Turan Melek yakınlığı tek doğru cevaplı soruya KONULMADI!
            "sorular": [
                {
                    "id": "divrigi-lit-q1",
                    "category": "kesfet",
                    "categoryLabel": "1. Görsel & Tanıma",
                    "type": "quiz",
                    "title": "Külliyenin Bölümleri",
                    "prompt": "Divriği Ulu Cami ve Darüşşifası hangi üç ana bölümden oluşan bir külliyedir?",
                    "options": [
                        "Cami, darüşşifa ve türbe",
                        "Kale, hamam ve köprü",
                        "Kervansaray, çeşme ve pazar",
                        "Saray, kütüphane ve saat kulesi",
                    ],
                    "answerIndex": 0,
                    "hints": ["Darüşşifa geçmişte hastane olarak kullanılırdı.", "Eserin kimlik kartına göz at."],
                    "explanation": "Belgede yapının cami, darüşşifa (şifahane) ve türbeden oluşan bir külliye olarak inşa edildiği belirtilir.",
                    "kaynakRef": "Kaynak 3, s. 133; Kaynak 5",
                },
                {
                    "id": "divrigi-lit-q2",
                    "category": "deger",
                    "categoryLabel": "2. UNESCO ve Koruma",
                    "type": "quiz",
                    "title": "Dünya Miras Listesi",
                    "prompt": "Divriği Ulu Cami ve Darüşşifası hangi yılda UNESCO Dünya Miras Listesi'ne alınmıştır?",
                    "options": ["1985", "1923", "1989", "2024"],
                    "answerIndex": 0,
                    "hints": ["1989 tescil yılı, 2024 ise yeniden açılış yılıdır.", "UNESCO kaydı 1980'li yılların ortasındadır."],
                    "explanation": "1985 yılında UNESCO Dünya Miras Listesi'ne kültürel varlık olarak dahil edilmiştir.",
                    "kaynakRef": "Kaynak 13 (UNESCO)",
                },
                {
                    "id": "divrigi-lit-q3",
                    "category": "tarih",
                    "categoryLabel": "3. Mimar ve Beylik",
                    "type": "quiz",
                    "title": "Yapının Mimarı",
                    "prompt": "Divriği Ulu Cami ve Darüşşifası'nın mimarı kim olarak bilinmektedir?",
                    "options": [
                        "Ahlatlı Muğis oğlu Hürrem Şah",
                        "Tiflisli Ahmed",
                        "Hattat Mehmed",
                        "Mimar Kemaleddin",
                    ],
                    "answerIndex": 0,
                    "hints": ["Tiflisli Ahmed minber ustası, Hattat Mehmed ise yazı ustasıdır.", "Mimar Ahlatlıdır."],
                    "explanation": "Yapının mimarı Ahlatlı Muğis oğlu Hürrem Şah olarak bilinmektedir.",
                    "kaynakRef": "Kaynak 1, s. 7; Kaynak 6, s. 5",
                },
                {
                    "id": "divrigi-lit-q4",
                    "category": "koru",
                    "categoryLabel": "4. Mirası Koru",
                    "type": "scenario",
                    "title": "Taş Süslemeleri Koruma",
                    "prompt": "UNESCO raporuna göre bu yapının taş süslemeleri hangi etkenlere karşı hassastır ve ziyaretçi olarak nasıl davranmalısın?",
                    "options": [
                        "Hava, nem ve tuza karşı hassastır; taşlara dokunmadan ve zarar vermeden incelemeliyim.",
                        "Hiçbir etken zarar vermez; kabartmalara dokunabilirim.",
                        "Sadece yaz aylarında etkilenir; taşları ıslatabilirim.",
                    ],
                    "answerIndex": 0,
                    "outcomes": [
                        "Harika! Nem, tuz ve hava koşulları taşlara zarar verebilir; dokunmadan incelemek korumaya katkı sağlar.",
                        "Taş süslemeler oldukça hassastır; temas yüzeye kalıcı zarar verebilir.",
                        "Nem ve su tahliyesi sorunları taşların aşınmasına yol açabilir.",
                    ],
                    "hints": ["Mirasımızı Koruyalım bölümüne bak."],
                    "explanation": "UNESCO değerlendirmesinde hava koşulları, nem, tuz ve su tahliyesi sorunları vurgulanmıştır.",
                    "kaynakRef": "Kaynak 13 (UNESCO Integrity)",
                },
                {
                    "id": "divrigi-lit-q5",
                    "category": "yorum",
                    "categoryLabel": "5. Tarihî Bilgi",
                    "type": "quiz",
                    "title": "Taç Kapı ve Malzeme",
                    "prompt": "Divriği Ulu Cami ve Darüşşifası'nın temel yapı malzemesi nedir ve kaç taç kapısı vardır?",
                    "options": [
                        "Kesme taş ve 4 taç kapı",
                        "Ahşap ve 2 taç kapı",
                        "Kerpiç ve 1 taç kapı",
                        "Cam ve 6 taç kapı",
                    ],
                    "answerIndex": 0,
                    "hints": ["Cami Kuzey, Cami Batı, Darüşşifa ve Şah Mahfili kapılarını say."],
                    "explanation": "Yapı kesme taştan inşa edilmiştir ve 4 taç kapısı bulunur.",
                    "kaynakRef": "Kaynak 2, 3, 5",
                },
            ],
            # Kullanıcı tarafından verilen birebir örnek seslendirme metinleri (yüksek standart!)
            "kisaSesMetni": (
                "Sivas'ın Divriği ilçesinde bulunan bu görkemli yapı, on üçüncü yüzyılın ilk yarısında Mengücek Beyliği döneminde inşa edildi. "
                "Cami, darüşşifa ve türbeden oluşan bu yapı topluluğu, özellikle taş süslemeleriyle dikkat çekiyor. "
                "Darüşşifa, geçmişte hastaların tedavi edildiği bir yerdi. "
                "Şimdi giriş kapılarını dikkatlice incele. "
                "Yüzlerce yıl önce taşlara işlenen bu güzellikleri korumak hepimizin sorumluluğu."
            ),
            "detayliSesMetni": (
                "Bir taşın üzerine ne kadar ayrıntılı şekiller işlenebileceğini hiç düşündün mü?\n\n"
                "Şimdi Sivas'ın Divriği ilçesinde bulunan, geçmişten günümüze ulaşmış çok özel bir yapıyı keşfediyoruz.\n\n"
                "Divriği Ulu Cami ve Darüşşifası, on üçüncü yüzyılın ilk yarısında Mengücek Beyliği döneminde inşa edildi.\n\n"
                "Camiyi Ahmed Şah, darüşşifayı ise Turan Melek yaptırdı. Yapının mimarı Ahlatlı Muğis oğlu Hürrem Şah'tır.\n\n"
                "Darüşşifa sözcüğü sana yabancı gelebilir. Burası geçmişte hastaların tedavi edildiği bir sağlık yapısıydı.\n\n"
                "Şimdi yapının giriş kapılarına dikkatlice bakalım. Birbirinden farklı taş süslemeleriyle bezenmiş dört taç kapı bulunuyor. "
                "Batı kapısında çift başlı kartal ve bir şahin figürü de yer alıyor.\n\n"
                "Bu eşsiz eser, bin dokuz yüz seksen beş yılında UNESCO Dünya Miras Listesi'ne alındı.\n\n"
                "Ancak nem, tuz ve hava koşulları zamanla bu değerli taş süslemelere zarar verebiliyor.\n\n"
                "Sence yüzlerce yıllık bu sanat eserini gelecek nesillere ulaştırmak için bizler neler yapabiliriz?"
            ),
            # Yalnızca mevcut v3.0.0 GLB modelinde GERÇEKTEN bulunan bölümlere bilgi noktası!
            "modelBilgiNoktalari": [
                {
                    "id": "divrigi-cennet-kapisi",
                    "name": "Cami Kuzey Taç Kapısı (Cennet Kapısı)",
                    "desc": "Kuzey cephedeki yüksek ve gösterişli giriş kapısıdır. Dış duvarların sadeliğiyle karşıtlık oluşturur.",
                    "purpose": "Camiye ana giriş sağlar ve yapının en dikkat çekici sanat odaklarından biridir.",
                    "artisticImportance": "Taş süslemeleriyle Mengücek Beyliği dönemi taş işçiliğinin öne çıkan örneklerindendir.",
                    "normPos": [0.08, 0.34, 0.44],
                    "kind": "evidence",
                    "photoAvailable": True,
                },
                {
                    "id": "divrigi-bati-kapisi",
                    "name": "Cami Batı Taç Kapısı",
                    "desc": "Minarenin bulunduğu batı cephesinde yer alır. Araştırmalarda çift başlı kartal ve şahin figürünün bu kapıda olduğu belirtilir.",
                    "purpose": "Camiye batı yönünden giriş sağlar.",
                    "artisticImportance": "Bir araştırmada çift başlı kartal devletin simgesi, şahin figürü ise adaletle ilişkilendirilmiştir (araştırmacı yorumu).",
                    "normPos": [-0.46, 0.30, 0.05],
                    "kind": "detail",
                    "photoAvailable": False,
                },
                {
                    "id": "divrigi-darussifa-kapisi",
                    "name": "Darüşşifa Taç Kapısı",
                    "desc": "Doğu cephesinde yer alan iki katlı hastane (darüşşifa) bölümünün anıtsal giriş kapısıdır.",
                    "purpose": "Geçmişte hastaların tedavi edildiği darüşşifa bölümüne giriş sağlar.",
                    "artisticImportance": "Diğer kapılardan farklı taş oyma kompozisyonuyla dikkat çeker.",
                    "normPos": [0.46, 0.32, 0.02],
                    "kind": "evidence",
                    "photoAvailable": False,
                },
                {
                    "id": "divrigi-ikiz-kulahlar",
                    "name": "Mihrap ve Türbe Taş Külahları",
                    "desc": "Çatı üzerinde yükselen iki konik taş örtüden büyük olanı mihrap, diğeri türbe bölümü üzerindedir.",
                    "purpose": "İç mekânları örter ve uzaktan yapının silüetini belirler.",
                    "artisticImportance": "Birbirinden farklı taş tonoz sisteminin dışa yansıyan önemli bölümlerindendir.",
                    "normPos": [0.08, 0.84, -0.05],
                    "kind": "detail",
                    "photoAvailable": True,
                },
                {
                    "id": "divrigi-minare",
                    "name": "Kuzeybatı Minaresi",
                    "desc": "Yapının kuzeybatı köşesindeki dairesel kaide üzerinde yükselen taş minaredir.",
                    "purpose": "Ezan okunan ve yapının uzak çevreden tanınmasını sağlayan bölümdür.",
                    "artisticImportance": "Kesme taş gövdesi ve silindirik burç kaidesiyle yapıya dengeli bir yükseklik katar.",
                    "normPos": [-0.42, 0.78, 0.32],
                    "kind": "detail",
                    "photoAvailable": True,
                },
            ],
            "notNote": "4. taç kapı (Şah Mahfili Taç Kapısı) ve minber/kitabe detayları mevcut dış kabuk 3B modelde görünmediği için rastgele model noktası konulmamış, metin/fotoğraf alanında açıklanmıştır.",
        }

    # Diğer 37 gelecek DOCX için genel otomatik taslak üretici
    def short_snip(txt, max_words=55):
        words = (txt or "").replace("\n", " ").split()
        if len(words) <= max_words:
            return " ".join(words)
        return " ".join(words[:max_words]).rstrip(",.;:") + "."

    return {
        "alternatifAdlar": [],
        "il": "Sivas",
        "ilce": "",
        "donem": "",
        "kimlikKarti": {"ozgunMetin": sec("01")},
        "konumBilgileri": {"ozgunMetin": sec("02")},
        "yapilisAmaci": {"ozgunMetin": sec("03")},
        "mimariOzellikler": {"ozgunMetin": sec("04")},
        "yapimMalzemeleri": {"ozgunMetin": sec("05")},
        "sanatsalOzellikler": {"ozgunMetin": sec("06")},
        "kitabeler": {"ozgunMetin": sec("07")},
        "tarihselOlaylar": {"ozgunMetin": sec("08")},
        "kulturelOnemi": {"ozgunMetin": sec("09")},
        "restorasyonlar": {"ozgunMetin": sec("10")},
        "korumaStatusu": {"ozgunMetin": sec("11")},
        "ozgunOzellikler": {"ozgunMetin": sec("12")},
        "ogrenciIcerigi": {
            "bolum1_taniyalim": {"baslik": "Eseri Tanıyalım", "metin": short_snip(sec("01") + " " + sec("03"), 60)},
            "bolum2_mimari": {"baslik": "Mimarisini Keşfedelim", "metin": short_snip(sec("04") + " " + sec("05") + " " + sec("06"), 60)},
            "bolum3_gecmis": {"baslik": "Geçmişe Yolculuk", "metin": short_snip(sec("08") + " " + sec("10"), 60)},
            "bolum4_biliyorMuydun": {"baslik": "Bunları Biliyor musun?", "maddeler": [short_snip(sec("12"), 45)]},
            "bolum5_koruyalim": {"baslik": "Mirasımızı Koruyalım", "metin": short_snip(sec("11"), 55)},
        },
        "kisaTanitim": short_snip(sec("01"), 28),
        "hizliKesif": {
            "tanitim": short_snip(sec("01"), 28),
            "ucOzellik": [short_snip(sec("04"), 15), short_snip(sec("05"), 12), short_snip(sec("09"), 12)],
            "ilgincBilgi": short_snip(sec("12"), 30),
            "gozlemGorevi": "Yapının dış cephesini ve giriş bölümünü dikkatlice incele.",
            "korumaMesaji": "Bu tarihî yapıyı zarar vermeden inceleyerek gelecek nesillere aktarabiliriz.",
        },
        "dikkatCekiciBilgiler": [short_snip(sec("12"), 40)],
        "kulturelMirasMesajlari": [short_snip(sec("11") or sec("09"), 40)],
        "gozlemGorevleri": [
            {"id": f"{mon_id}-gozlem-1", "tur": "Gözlem yapma", "baslik": "Cephe İncelemesi", "gorev": "Yapının giriş cephesindeki taş işçiliğini incele.", "modeldeGorulebilir": False},
            {"id": f"{mon_id}-gozlem-2", "tur": "Mimari ayrıntı bulma", "baslik": "Malzeme Keşfi", "gorev": "Yapıda kullanılan temel malzemeleri fark et.", "modeldeGorulebilir": False},
            {"id": f"{mon_id}-gozlem-3", "tur": "Kültürel mirası koruma", "baslik": "Geleceğe Aktarım", "gorev": "Bu eseri korumak için neler yapabileceğini düşün.", "modeldeGorulebilir": False},
        ],
        "kesifEtkinlikleri": ["Giriş bölümünü incele", "Malzemeleri belirle", "Koruma fikri üret"],
        "sorular": [],
        "kisaSesMetni": short_snip(sec("01") + " " + sec("12"), 65),
        "detayliSesMetni": short_snip(sec("01") + " " + sec("04") + " " + sec("06") + " " + sec("11"), 155),
        "modelBilgiNoktalari": [],
    }


# ----------------------------------------------------------------------------
# 4. Gerçek Türkçe MP3 Ses Üretimi (edge-tts + mutagen süre ölçümü)
# ----------------------------------------------------------------------------
async def synthesize_mp3(text: str, out_path: Path):
    import edge_tts
    out_path.parent.mkdir(parents=True, exist_ok=True)
    comm = edge_tts.Communicate(text=text, voice=TTS_VOICE, rate=TTS_RATE, pitch=TTS_PITCH)
    await comm.save(str(out_path))


def inspect_mp3(mp3_path: Path):
    from mutagen.mp3 import MP3
    audio = MP3(str(mp3_path))
    return {
        "bytes": mp3_path.stat().st_size,
        "durationSec": round(float(audio.info.length), 2),
        "sampleRateHz": int(audio.info.sample_rate),
        "bitrateKbps": int(round(audio.info.bitrate / 1000)),
        "channels": int(audio.info.channels),
        "mode": "mono" if int(audio.info.channels) == 1 else "stereo",
    }


def ensure_audio_pair(eser_no: str, slug_base: str, short_text: str, long_text: str, prev_rec: dict, skip: bool, force: bool):
    out_dir = AUDIO_BASE / eser_no
    short_file = f"{eser_no}_{slug_base}_kisa.mp3"
    long_file = f"{eser_no}_{slug_base}_detayli.mp3"
    short_path = out_dir / short_file
    long_path = out_dir / long_file

    short_hash = sha256_text(short_text)
    long_hash = sha256_text(long_text)
    prev_meta = (prev_rec or {}).get("sesMeta") or {}

    result = {
        "kisaSesDosyasi": f"assets/audio/eserler/{eser_no}/{short_file}",
        "detayliSesDosyasi": f"assets/audio/eserler/{eser_no}/{long_file}",
        "kisaSesSuresi": None,
        "detayliSesSuresi": None,
        "sesUretimDurumu": "beklemede",
        "sesMeta": {
            "voice": TTS_VOICE,
            "rate": TTS_RATE,
            "engine": "edge-tts (ücretsiz nöral Türkçe erkek ses)",
            "shortTextHash": short_hash,
            "longTextHash": long_hash,
            "updatedAt": datetime.datetime.now().isoformat(timespec="seconds"),
            "shortTech": None,
            "longTech": None,
            "errors": [],
        },
    }

    if skip:
        result["sesUretimDurumu"] = "atlandi"
        return result

    need_short = force or (not short_path.exists()) or (prev_meta.get("shortTextHash") != short_hash)
    need_long = force or (not long_path.exists()) or (prev_meta.get("longTextHash") != long_hash)

    try:
        if need_short:
            asyncio.run(synthesize_mp3(short_text, short_path))
        if need_long:
            asyncio.run(synthesize_mp3(long_text, long_path))
    except Exception as ex:
        result["sesUretimDurumu"] = "hata"
        result["sesMeta"]["errors"].append(str(ex))
        return result

    if short_path.exists() and short_path.stat().st_size > 1000:
        s_info = inspect_mp3(short_path)
        result["kisaSesSuresi"] = s_info["durationSec"]
        result["sesMeta"]["shortTech"] = s_info
    if long_path.exists() and long_path.stat().st_size > 1000:
        l_info = inspect_mp3(long_path)
        result["detayliSesSuresi"] = l_info["durationSec"]
        result["sesMeta"]["longTech"] = l_info

    if result["kisaSesSuresi"] and result["detayliSesSuresi"]:
        result["sesUretimDurumu"] = "tamamlandi"
    else:
        result["sesUretimDurumu"] = "kismi"
    return result


# ----------------------------------------------------------------------------
# 5. Ana İçe Aktarma Akışı
# ----------------------------------------------------------------------------
def write_outputs_and_mirror(db: dict, active_mons: list, last_report: dict):
    DATA_JSON.parent.mkdir(parents=True, exist_ok=True)
    DATA_JSON.write_text(json.dumps(db, ensure_ascii=False, indent=2), encoding="utf-8")

    # 38 eserlik genel ilerleme tablosu
    progress_rows = []
    for idx, m in enumerate(active_mons, start=1):
        rec = db.get(m["id"])
        if rec:
            status = "Tamamlandı" if rec.get("sesUretimDurumu") == "tamamlandi" else (
                "Ses hazırlanıyor" if rec.get("sesUretimDurumu") in ("atlandi", "beklemede") else "Kontrol bekliyor"
            )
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
        "lastImport": last_report,
        "summary": {
            "totalMonuments": len(active_mons),
            "importedCount": len(db),
            "audioReadyCount": sum(1 for r in db.values() if r.get("sesUretimDurumu") == "tamamlandi"),
        },
        "progressTable": progress_rows,
    }
    REPORT_JSON.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    # Tarayıcı uyumlu JS sarmalayıcı (file:// + CDN + zero-fetch!)
    js_content = (
        "// Otomatik üretildi: scripts/import_eser_docx.py\n"
        "// Kök ve Web Sitem/ aynası çift yazım ile eşit tutulur.\n\n"
        f"window.ESER_SOZLUK = {json.dumps(GLOSSARY, ensure_ascii=False, indent=2)};\n\n"
        f"window.ESERLER_ICERIK = {json.dumps(db, ensure_ascii=False, indent=2)};\n\n"
        f"window.ESER_ILERLEME_TABLOSU = {json.dumps(progress_rows, ensure_ascii=False, indent=2)};\n"
    )
    CONTENT_JS.write_text(js_content, encoding="utf-8")

    # Çift-ayna kopyalama (Web Sitem/projeler/projem-1/)
    for src in [DATA_JSON, REPORT_JSON, CONTENT_JS]:
        rel = src.relative_to(PROJ_ROOT)
        dst = MIRROR_ROOT / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)

    for rec in db.values():
        for key in ("kisaSesDosyasi", "detayliSesDosyasi"):
            rel_p = rec.get(key)
            if rel_p:
                src = PROJ_ROOT / rel_p
                if src.exists():
                    dst = MIRROR_ROOT / rel_p
                    dst.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(src, dst)


def main():
    ap = argparse.ArgumentParser(description="Sivas Kültürel Miras DOCX İçe Aktarıcı & MP3 Üretici")
    ap.add_argument("docx", help="İşlenecek DOCX dosyasının yolu")
    ap.add_argument("--skip-audio", action="store_true", help="MP3 üretimini atla")
    ap.add_argument("--force-audio", action="store_true", help="Hash aynı olsa bile MP3 yeniden üret")
    args = ap.parse_args()

    docx_path = Path(args.docx)
    if not docx_path.exists():
        print(f"HATA: Dosya bulunamadı: {docx_path}", file=sys.stderr)
        sys.exit(2)

    active_mons = load_active_monuments()
    parsed = parse_docx(docx_path)
    mon, match_kind, match_score = match_monument(parsed["docTitle"], active_mons)

    if not mon:
        print(json.dumps({
            "status": "REVIEW_REQUIRED",
            "fileName": docx_path.name,
            "docTitle": parsed["docTitle"],
            "score": match_score,
            "message": "Eser kesin olarak eşleştirilemedi; hiçbir kayıt değiştirilmedi.",
        }, ensure_ascii=False, indent=2))
        sys.exit(3)

    db = {}
    if DATA_JSON.exists():
        db = json.loads(DATA_JSON.read_text(encoding="utf-8"))
    prev_rec = db.get(mon["id"])

    curated = build_curated_profile(mon["id"], parsed)
    eser_no = mon.get("orderNo") or "01"
    # Dosya adlandırma (ör: 01_divrigi_ulu_cami_kisa.mp3)
    slug_base = "divrigi_ulu_cami" if mon["id"] == "divrigi-ulu-camii" else slugify_file(mon["name"])

    audio_info = ensure_audio_pair(
        eser_no,
        slug_base,
        curated["kisaSesMetni"],
        curated["detayliSesMetni"],
        prev_rec,
        skip=args.skip_audio,
        force=args.force_audio,
    )

    academic_sections = {
        k: {
            "num": v["num"],
            "title": v["title"],
            "text": "\n\n".join(p["text"] for p in v["paragraphs"]),
            "paragraphs": v["paragraphs"],
        }
        for k, v in parsed["sections"].items()
    }

    record = {
        "id": mon["id"],
        "eserNo": eser_no,
        "eserAdi": mon["name"],
        "belgeBasligi": parsed["docTitle"],
        "alternatifAdlar": curated.get("alternatifAdlar", []),
        "eserTuru": mon.get("category", mon.get("type", "")),
        "il": curated.get("il", "Sivas"),
        "ilce": mon.get("district", ""),
        "donem": curated.get("donem", mon.get("period", "")),
        "yapimTarihi": curated.get("yapimTarihi", mon.get("buildYear", "")),
        "alternatifYapimTarihleri": curated.get("alternatifYapimTarihleri", []),
        "yaptiranlar": curated.get("yaptiranlar", []),
        "mimarlar": curated.get("mimarlar", []),
        "ustalar": curated.get("ustalar", []),
        "kimlikKarti": curated.get("kimlikKarti", {}),
        "konumBilgileri": curated.get("konumBilgileri", {}),
        "yapilisAmaci": curated.get("yapilisAmaci", {}),
        "mimariOzellikler": curated.get("mimariOzellikler", {}),
        "yapimMalzemeleri": curated.get("yapimMalzemeleri", {}),
        "sanatsalOzellikler": curated.get("sanatsalOzellikler", {}),
        "kitabeler": curated.get("kitabeler", {}),
        "tarihselOlaylar": curated.get("tarihselOlaylar", {}),
        "kulturelOnemi": curated.get("kulturelOnemi", {}),
        "restorasyonlar": curated.get("restorasyonlar", {}),
        "korumaStatusu": curated.get("korumaStatusu", {}),
        "ozgunOzellikler": curated.get("ozgunOzellikler", {}),
        "akademikIcerik": {
            "baslik": parsed["docTitle"],
            "bolumler": academic_sections,
        },
        "ogrenciIcerigi": curated["ogrenciIcerigi"],
        "kisaTanitim": curated["kisaTanitim"],
        "hizliKesif": curated["hizliKesif"],
        "dikkatCekiciBilgiler": curated["dikkatCekiciBilgiler"],
        "kulturelMirasMesajlari": curated["kulturelMirasMesajlari"],
        "gozlemGorevleri": curated["gozlemGorevleri"],
        "kesifEtkinlikleri": curated["kesifEtkinlikleri"],
        "sorular": curated["sorular"],
        "kaynakca": parsed["sources"],
        "kaynakEslestirmeleri": parsed["mappings"],
        "kaynakKontrolNotlari": parsed["controlNotes"],
        "tumBaglantilar": parsed["allHyperlinks"],
        "benzersizUrller": parsed["uniqueUrls"],
        "kisaSesMetni": curated["kisaSesMetni"],
        "detayliSesMetni": curated["detayliSesMetni"],
        **audio_info,
        "modelBilgiNoktalari": curated.get("modelBilgiNoktalari", []),
        "kaynakDosyaAdi": docx_path.name,
        "kaynakDosyaSurumu": (prev_rec.get("kaynakDosyaSurumu", 0) + 1) if prev_rec else 1,
        "sonGuncellemeTarihi": datetime.datetime.now().isoformat(timespec="seconds"),
        "icerikKontrolDurumu": "dogrulandi_kismi_kaynak_denetimli",
    }

    db[mon["id"]] = record

    last_report = {
        "fileName": docx_path.name,
        "monumentId": mon["id"],
        "eserNo": eser_no,
        "eserAdi": mon["name"],
        "matchKind": match_kind,
        "matchScore": match_score,
        "infoCategoriesCount": len([k for k in parsed["sections"] if k != "13"]),
        "totalSectionsWithRefs": len(parsed["sections"]),
        "sourcesCount": len(parsed["sources"]),
        "tablesCount": parsed["tablesCount"],
        "mappingsCount": len(parsed["mappings"]),
        "hyperlinksCount": len(parsed["allHyperlinks"]),
        "uniqueUrlsCount": len(parsed["uniqueUrls"]),
        "controlNotesCount": len(parsed["controlNotes"]),
        "shortAudioStatus": record["sesUretimDurumu"],
        "shortAudioFile": record["kisaSesDosyasi"],
        "shortAudioSec": record["kisaSesSuresi"],
        "shortAudioTech": record["sesMeta"].get("shortTech"),
        "longAudioFile": record["detayliSesDosyasi"],
        "longAudioSec": record["detayliSesSuresi"],
        "longAudioTech": record["sesMeta"].get("longTech"),
        "observationsCount": len(record["gozlemGorevleri"]),
        "questionsCount": len(record["sorular"]),
        "modelHotspotsCount": len(record["modelBilgiNoktalari"]),
        "errors": record["sesMeta"].get("errors", []),
    }

    write_outputs_and_mirror(db, active_mons, last_report)
    print(json.dumps(last_report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
