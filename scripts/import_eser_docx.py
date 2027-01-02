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
    "fıkıh": "İslam hukukunu inceleyen ve kurallarını araştıran bilim dalı.",
    "dârü’l-hadis": "Hz. Muhammed'in söz ve davranışlarının (hadis) öğretildiği tarihî eğitim kurumu.",
    "darülkurra": "Kur'an-ı Kerim okuma eğitiminin verildiği medrese bölümü.",
    "müderris": "Selçuklu ve Osmanlı medreselerinde ders veren öğretmen.",
    "mukarnas": "Kapı, mihrap veya nişlerin üst kısmında bal peteğini andıran kademeli taş süsleme.",
    "kabara": "Yapıların kapı veya duvarlarında bulunan yuvarlak, kabartmalı süsleme ögesi.",
    "mâ’kılî": "Harflerin köşeli ve geometrik biçimde düzenlendiği çini veya tuğla yazı türü.",
    "kûfi": "Köşeli ve düz çizgilerden oluşan eski bir Arapça hat (yazı) türü.",
    "niş": "Bir duvarın içine doğru açılmış küçük oyuk veya girinti bölümü.",
    "hazire": "Cami, türbe veya medreselerin çevresinde duvarla ayrılmış küçük mezarlık alanı.",
    "son cemaat yeri": "Caminin ana giriş önünde, cemaatin namaz kılabildiği yarı açık bölüm.",
    "vakfiye": "Bir vakfın amacını, gelirlerini ve kurallarını belirten resmî tarihî belge.",
    "şerefe": "Minarede ezan okunması için yapılan balkon biçimindeki bölüm.",
    "petek": "Minarede şerefe ile külah arasındaki üst gövde bölümü.",
    "külah": "Minare veya türbelerin üstünü örten konik biçimli çatı bölümü.",
    "çini mozaik": "Farklı renkli küçük çini parçalarının desen oluşturacak şekilde birleştirilmesi tekniği.",
    "sırlı tuğla": "Üzeri parlak ve renkli cam benzeri bir tabakayla kaplanmış pişmiş tuğla.",
    "hayat ağacı": "Tarihî sanat eserlerinde bereket, yaşam, bilim veya sonsuzluğu simgeleyen ağaç motifi.",
    "rumi": "Anadolu Selçuklu sanatında sık kullanılan kıvrımlı ve stilize yaprak/hayvan kaynaklı süsleme motifi.",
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
    # Tüm URL'lerden #page=... ve #... parçalarını atarak taban URL -> kaynakNo haritası kur
    def _base_url(u: str) -> str:
        return (u or "").split("#", 1)[0].rstrip("/").lower()

    url_to_srcno = {}
    for s in sources:
        for lk in s.get("baglantilar", []):
            bu = _base_url(lk.get("url", ""))
            if bu and bu not in url_to_srcno:
                url_to_srcno[bu] = s["kaynakNo"]

    def _resolve_srcno(label: str, url: str) -> int:
        # 1) Önce açık "N. " öneki (03 ve 04 formatları)
        nm = re.match(r"^(?:Kaynak\s+)?(\d+)\s*[.\-·•]", (label or "").strip())
        if nm:
            cand = int(nm.group(1))
            if any(s["kaynakNo"] == cand for s in sources):
                return cand
        # 2) Taban URL eşleşmesi (02 formatı için %100 güvenilir)
        bu = _base_url(url)
        if bu in url_to_srcno:
            return url_to_srcno[bu]
        # 3) Yazar adı / yıl yedek eşleşmesi
        nl = norm_tr(label)
        for s in sources:
            ya = norm_tr(s.get("yazar", "").split(",")[0])
            if ya and ya in nl:
                return s["kaynakNo"]
        return 0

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
            raw_lines = [ln.strip() for ln in c2_text.splitlines() if ln.strip()]

            # Format A (01/06/07/08/09/10): "Kaynak N [·•-] <bölüm/sayfa>\n(Bul|Ara): <ifade>"
            if any(re.match(r"^Kaynak\s+\d+\b", ln) for ln in raw_lines):
                link_idx = 0
                cur_ref = None
                for ln in raw_lines:
                    km = re.match(r"^Kaynak\s+(\d+)(?:\s*[·•\-]\s*(.*?))?(?:\s*(?:Bul|Ara):\s*(.+))?$", ln)
                    if km:
                        if cur_ref:
                            src_refs.append(cur_ref)
                        s_no = int(km.group(1))
                        detail = (km.group(2) or "").strip()
                        bul_inline = (km.group(3) or "").strip()
                        pm = re.search(r"PDF\s*(?:s\.\s*)?(\d+)", detail, re.I)
                        sm = re.search(r"\bs\.\s*([0-9\-–]+)", detail)
                        lk_obj = c2_links[link_idx] if link_idx < len(c2_links) else None
                        if lk_obj:
                            link_idx += 1
                        cur_ref = {
                            "kaynakNo": s_no,
                            "bolumSayfa": detail.replace("Bul:", "").strip() or (lk_obj["text"] if lk_obj else f"Kaynak {s_no}"),
                            "sayfaNo": sm.group(1) if sm else "",
                            "pdfSayfaNo": pm.group(1) if pm else "",
                            "aramaIfadesi": bul_inline,
                            "url": lk_obj["url"] if lk_obj else "",
                            "linkText": lk_obj["text"] if lk_obj else "",
                        }
                    elif (ln.startswith("Bul:") or ln.startswith("Ara:")) and cur_ref:
                        cur_ref["aramaIfadesi"] = re.sub(r"^(?:Bul|Ara):\s*", "", ln).strip()
                if cur_ref:
                    src_refs.append(cur_ref)
                while link_idx < len(c2_links):
                    lk = c2_links[link_idx]
                    link_idx += 1
                    if src_refs:
                        src_refs[-1].setdefault("ekBaglantilar", []).append(lk)
            else:
                # Format B (02/03/04): Her w:hyperlink metni tam kaynak başlığını taşır; ardından "Ara: ..." gelir.
                flat_c2 = re.sub(r"\s+", " ", c2_text).strip()
                # Bağlantıların flat_c2 içindeki başlangıç/bitiş konumlarını bul
                spans = []
                cursor = 0
                for lk in c2_links:
                    lt = re.sub(r"\s+", " ", (lk.get("text") or "")).strip()
                    pos = flat_c2.find(lt, cursor) if lt else -1
                    if pos >= 0:
                        spans.append((pos, pos + len(lt), lt, lk))
                        cursor = pos + len(lt)
                    else:
                        spans.append((-1, -1, lt, lk))

                for idx, (st, en, lt, lk) in enumerate(spans):
                    seg = ""
                    if en >= 0:
                        next_st = len(flat_c2)
                        for j in range(idx + 1, len(spans)):
                            if spans[j][0] >= 0:
                                next_st = spans[j][0]
                                break
                        seg = flat_c2[en:next_st].strip()
                    # seg içindeki bölüm/sayfa ve "Ara: ..." kısmını ayır
                    bolum_part = ""
                    ara_part = ""
                    am = re.search(r"\bAra:\s*(.+)$", seg)
                    if am:
                        ara_part = am.group(1).strip().rstrip("/").strip()
                        bolum_part = seg[:am.start()].strip().rstrip(".").strip()
                    else:
                        bolum_part = seg.strip().rstrip("/").strip()

                    full_detail = " — ".join(x for x in [lt, bolum_part] if x)
                    pm = re.search(r"PDF\s*(?:s\.\s*)?(\d+)", full_detail, re.I)
                    sm = re.search(r"\bs\.\s*([0-9\-–]+)", full_detail)
                    src_refs.append({
                        "kaynakNo": _resolve_srcno(lt, lk.get("url", "")),
                        "bolumSayfa": full_detail,
                        "sayfaNo": sm.group(1) if sm else "",
                        "pdfSayfaNo": pm.group(1) if pm else "",
                        "aramaIfadesi": ara_part,
                        "url": lk.get("url", ""),
                        "linkText": lt,
                    })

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

    if mon_id == "cifte-minareli-medrese":
        return {
            "alternatifAdlar": ["Vezir Şemseddin Medresesi", "Dârü'l-Hadis (Hadis Okulu)"],
            "il": "Sivas",
            "ilce": "Merkez",
            "donem": "13. yüzyıl (Anadolu Selçuklu dönemi)",
            "beylik": "Anadolu Selçuklu dönemi (İlhanlı veziri tarafından yaptırılmıştır)",
            "yapimTarihi": "1271–1272 (Hicrî 670)",
            "alternatifYapimTarihleri": [
                "1271 (Kültür Portalı — Hicrî 670 karşılığı)",
                "1271–1272 (TDV İslâm Ansiklopedisi — Ertuğrul, 1993)",
            ],
            "yaptiranlar": [
                {"rol": "Banisi", "ad": "İlhanlı veziri Sahip Şemseddin Muhammed Cüveyni"},
            ],
            "mimarlar": ["Kesin olarak bilinmiyor (kitabede okunamamaktadır)"],
            "ustalar": [
                {"rol": "Bazı araştırmacıların atfı (kesin değil)", "ad": "Kölük bin Abdullah"},
            ],
            "kimlikKarti": {
                "tamAd": "Çifte Minareli Medrese",
                "alternatifAdlar": ["Vezir Şemseddin Medresesi", "Dârü'l-Hadis (Hadis Okulu)"],
                "eserTuru": "Medrese",
                "donem": "13. yüzyıl (Anadolu Selçuklu dönemi)",
                "beylik": "İlhanlı veziri tarafından yaptırılmış Anadolu Selçuklu dönemi eseri",
                "yapimTarihiGorusleri": "Hicrî 670 — kaynaklarda 1271 veya 1271–1272 olarak verilir",
                "yaptiranlar": "Sahip Şemseddin Muhammed Cüveyni",
                "mimar": "Kitabede okunamadığından kesin bilinmiyor (bazı araştırmacılar Kölük bin Abdullah kabul eder)",
                "ustalar": "Özgün taş, tuğla ve çini ustaları (belgede ek isim verilmemiştir)",
                "ozgunMetin": sec("01"),
            },
            "konumBilgileri": {
                "il": "Sivas",
                "ilce": "Merkez",
                "mahalle": "Eski Kale Mahallesi",
                "acikAdres": "Eski Kale Mahallesi, Çifteminare Sokak No: 1, Merkez/Sivas (Şifaiye Medresesi'nin karşısı)",
                "ozgunMetin": sec("02"),
            },
            "yapilisAmaci": {
                "ilkAmac": "Dinî bilimlerin, hadis ilminin ve İslam hukukunun öğretildiği bir medrese olarak kurulmuştur.",
                "gecmisKullanimlar": [
                    "Yıkılan bölümünün yerine 1882 yılında hastane binası yapılmıştır.",
                    "Aynı bina daha sonra askerî ortaokul (Askerî Rüştiye) ve ilkokul olarak kullanılmıştır.",
                ],
                "ozgunMetin": sec("03"),
            },
            "mimariOzellikler": {
                "plan": "Açık avlulu, dört eyvanlı ve iki katlı (1960'lı yıllar kazılarına göre; günümüze esas olarak doğu giriş cephesi ulaşmıştır)",
                "olculer": "Ön cephe genişliği: 37,54 metre",
                "katSayisi": "Kazılara göre 2 katlı",
                "tackapiSayisi": 1,
                "tackapilar": ["Doğu giriş taç kapısı (üzerinde iki minare yükselir)"],
                "disCephe": "Pencere ve nişler asimetrik yerleştirilmiş; köşelerde silindirik yarım sütunlar bulunur.",
                "ustOrtu": "Dikdörtgen kaideler üzerinde yükselen silindirik gövdeli iki minare, şerefeler ve sonradan yenilenmiş petek-külahlar",
                "ozgunMetin": sec("04"),
            },
            "yapimMalzemeleri": {
                "malzemeler": ["Kesme taş", "Tuğla", "Mermer", "Firuze ve patlıcan moru sırlı çiniler"],
                "teknikler": ["Taş işçiliği", "Tuğla-çini mozaik ve geometrik yazı tekniği (mâ'kılî)"],
                "ozgunMetin": sec("05"),
            },
            "sanatsalOzellikler": {
                "ozet": "Taç kapıda asimetrik bitkisel ve geometrik desenler (figürlü süsleme yoktur). Güney yan niş üstünde beş kollu yıldızlı yuvarlak kabara. Minarelerde firuze ve mor çinilerle köşeli mâ'kılî yazı.",
                "yorumNotu": "Bir araştırmada yüksek minareleri ve gösterişli taç kapısıyla İlhanlı yönetiminin Sivas'taki siyasi gücünü yansıttığı yorumu yapılmıştır (kesin tarihsel hüküm değil, araştırmacı görüşüdür).",
                "ozgunMetin": sec("06"),
            },
            "kitabeler": {
                "bulunduguBolum": "Taç kapı, eyvan hücre duvarları ve minare kaideleri",
                "yaziDili": "Arapça",
                "yaziTuru": "Celî, kûfi ve mâ'kılî",
                "not": "Taç kapı en üstünde beyaz mermerde Tevbe suresinin 122. ayeti yer alır. Eyvan hücre duvarlarında kûfi yazıyla Allah adı; kuzey minare panosunda Allah, güneyde Muhammed, Ebubekir, Ömer, Osman ve Ali isimleri tespit edilmiştir. Belgede tam özgün metinler bulunmadığı için eklenmemiştir.",
                "ozgunMetin": sec("07"),
            },
            "tarihselOlaylar": {
                "kisiler": ["Sahip Şemseddin Muhammed Cüveyni", "Osman Hamdi Bey (15 Haziran 1908 onarım girişimi)", "Haluk Karamağaralı (1960'lı yıllar kazı başkanı)", "Sırrı Paşa"],
                "olaylar": [
                    "15 Haziran 1908'de Müze-i Hümayun Müdürü Osman Hamdi Bey medresenin onarılmasını gündeme getirmiştir.",
                    "1972'de yıldırım düşmesi sonucu güney minare gövdesinde oluşan çatlaklar Vakıflar Genel Müdürlüğü'nce onarılmıştır.",
                ],
                "ozgunMetin": sec("08"),
            },
            "kulturelOnemi": {"ozgunMetin": sec("09")},
            "restorasyonlar": {
                "gunumuzeUlasmayan": "Sırrı Paşa döneminde harap ön cephe dışındaki bölümler yıktırılmış, ana eyvan yerine 1882'de hastane yapılmıştır. 1960'lı yıllarda kazılar yapılmış, 1946 ve 1972 onarımlarının ardından 2007–2010'da ön cephe ve minareler yenilenmiştir.",
                "ozgunMetin": sec("10"),
            },
            "korumaStatusu": {
                "unescoYili": 2014,
                "unescoKayitNo": "5907",
                "unescoDurumu": "UNESCO Dünya Mirası Geçici Listesi — Anadolu Selçuklu Medreseleri",
                "tescilTarihi": "8 Temmuz 1977",
                "tescilKararNo": "A-646",
                "riskler": ["Zamanla dökülen çiniler", "Yıldırım ve hava koşulları", "Özgün biçimi bozabilen hatalı onarım riski"],
                "ozgunMetin": sec("11"),
            },
            "ozgunOzellikler": {"ozgunMetin": sec("12")},
            "ogrenciIcerigi": {
                "bolum1_taniyalim": {
                    "baslik": "Eseri Tanıyalım",
                    "metin": "Çifte Minareli Medrese, Sivas'ın merkezinde Şifaiye Medresesi'nin karşısında yer alır. Vezir Şemseddin Medresesi ve Dârü'l-Hadis (Hadis Okulu) adlarıyla da bilinir. On üçüncü yüzyılda Anadolu Selçuklu döneminde İlhanlı veziri Sahip Şemseddin Muhammed Cüveyni tarafından yaptırılmıştır. Mimarının adı kitabede okunamadığından kesin bilinmemektedir.",
                    "tarihNotu": "Kitabede Hicrî 670 tarihi yer alır; kaynaklarda 1271 veya 1271–1272 olarak geçer.",
                },
                "bolum2_mimari": {
                    "baslik": "Mimarisini Keşfedelim",
                    "metin": "Kazılara göre yapı açık avlulu, dört eyvanlı ve iki katlıydı. Günümüze esas olarak 37,54 metre genişliğindeki doğu giriş cephesi ulaşmıştır. Kesme taş cephenin ortasındaki taç kapının üzerinde tuğla ve sırlı çinilerle bezeli iki minare yükselir. Pencereler ve nişler simetrik olmayan bir düzenle yerleştirilmiştir; güney niş üstünde yıldızlı bir kabara bulunur.",
                },
                "bolum3_gecmis": {
                    "baslik": "Geçmişe Yolculuk",
                    "metin": "Geçmişte dinî bilimlerin, hadis ilminin ve İslam hukukunun öğretildiği bir eğitim yapısıydı. Sırrı Paşa döneminde yıkılan bölümünün yerine 1882'de hastane, sonra askerî ortaokul ve ilkokul yapılmıştır. Osman Hamdi Bey 1908'de yapının onarımını gündeme getirmiştir. 1946, 1972 ve 2007–2010 yıllarında onarılmış; 1960'lı yıllarda kazıları yapılmıştır.",
                },
                "bolum4_biliyorMuydun": {
                    "baslik": "Bunları Biliyor musun?",
                    "maddeler": [
                        "Taç kapısı üzerinde iki minare bulunan az sayıdaki tarihî yapıdan biridir.",
                        "Girişin kuzeyindeki bir niş, Konya İnce Minareli Medrese'nin taç kapısının küçük bir örneği biçiminde tasarlanmıştır.",
                        "Minarelerde firuze ve patlıcan moru çinilerle oluşturulan köşeli yazı türüne mâ'kılî denir.",
                    ],
                },
                "bolum5_koruyalim": {
                    "baslik": "Mirasımızı Koruyalım",
                    "metin": "Çifte Minareli Medrese 8 Temmuz 1977'de A-646 sayılı kararla tescil edilmiş, 2014'te 'Anadolu Selçuklu Medreseleri' başlığıyla UNESCO Dünya Mirası Geçici Listesi'ne alınmıştır. Bazı onarımlarda çini ve yazı süslemelerinin özgün biçiminin bozulabildiği belirtilmiştir. Bilimsel koruma ve dokunmadan inceleme çok önemlidir.",
                },
            },
            "kisaTanitim": "Sivas merkezdeki Çifte Minareli Medrese, 13. yüzyılda yaptırılan bir hadis okuludur. Taç kapısı üzerindeki firuze çinili iki minaresiyle Sivas'ın sembolüdür ve UNESCO Geçici Listesi'ndedir.",
            "hizliKesif": {
                "tanitim": "Sivas merkezdeki Çifte Minareli Medrese, 13. yüzyılda yaptırılan bir hadis okuludur. Taç kapı üzerindeki firuze çinili iki minaresiyle şehrin en tanınan simgesidir.",
                "ucOzellik": [
                    "Taç kapı üzerinde iki minare yükselen nadir 13. yüzyıl medresesi",
                    "Kesme taş cephede simetrik olmayan nişler ve beş kollu yıldızlı kabara",
                    "Firuze ve mor çinilerle işlenmiş köşeli mâ'kılî yazı süslemeleri",
                ],
                "ilgincBilgi": "Girişin kuzeyindeki küçük bir niş, Konya İnce Minareli Medrese'nin taç kapısının minyatür bir örneği gibi tasarlanmıştır.",
                "gozlemGorevi": "Ön cephedeki sağ ve sol pencere ile nişlere bak: İki taraf birebir simetrik mi, yoksa farklılıklar var mı?",
                "korumaMesaji": "Minarelerdeki firuze ve mor çiniler çok narindir; onları dokunmadan incelemeli ve bilimsel restorasyona özen göstermeliyiz.",
            },
            "dikkatCekiciBilgiler": [
                "Taç kapısı üzerinde iki minare bulunan az sayıdaki tarihî yapıdan biridir.",
                "Girişin kuzeyindeki niş, Konya İnce Minareli Medrese'nin taç kapısının küçük bir örneği gibi tasarlanmıştır.",
                "Güney yan niş üstünde birbirini kesen beş kollu yıldızlı kabara vardır.",
                "Minare kaidelerinin kuzeyinde Allah, güneyinde Muhammed, Ebubekir, Ömer, Osman ve Ali isimleri tespit edilmiştir.",
            ],
            "kulturelMirasMesajlari": [
                "Çifte Minareli Medrese'nin yalnızca ön cephesi günümüze tam olarak ulaşmıştır; ayakta kalan her taş ve çini parçası geçmişin değerli bir izidir.",
                "Geçmişteki bazı onarımların çini ve yazı biçimini etkileyebildiği bilindiği için, tarihî eserleri uzmanların yürüttüğü bilimsel yöntemlerle korumak gerekir.",
                "Sivas'ın sembolü olan bu yapı 2014'ten beri UNESCO Dünya Mirası Geçici Listesi'ndedir; çevresini temiz tutmak ve zarar vermemek bizim görevimizdir.",
            ],
            "gozlemGorevleri": [
                {
                    "id": "cifte-gozlem-1",
                    "tur": "Gözlem yapma",
                    "baslik": "Taç Kapı ve Simetriyi İncele",
                    "gorev": "3B modelde ön cephedeki taç kapının sağ ve solundaki pencere, niş ve sütunları karşılaştır. Hangi taş işçiliği ayrıntıları dikkatini çekiyor?",
                    "modeldeGorulebilir": True,
                },
                {
                    "id": "cifte-gozlem-2",
                    "tur": "Mimari ayrıntı bulma",
                    "baslik": "Arka Cephe Çini Panolarını ve Temel İzlerini Bul",
                    "gorev": "Modelin arkasına geçerek minarelerdeki firuze çinili kare panoları ve kazılarda ortaya çıkarılan alçak temel duvarlarını incele.",
                    "modeldeGorulebilir": True,
                },
                {
                    "id": "cifte-gozlem-3",
                    "tur": "Kültürel mirası koruma",
                    "baslik": "Sadece Ön Cephe Neden Kaldı?",
                    "gorev": "Bir eserin yıkılma tehlikesi karşısında Osman Hamdi Bey gibi koruma girişimleri ve bilimsel restorasyon neden bu kadar önemlidir?",
                    "modeldeGorulebilir": True,
                },
            ],
            "kesifEtkinlikleri": [
                "Taç kapının üzerinde yükselen iki minareyi ve şerefelerini incele.",
                "Ön cephedeki niş, pencere ve köşe yarım sütunlarını say.",
                "Kültürel mirasın korunmasında çini ve yazıların özgünlüğünün önemini tartış.",
            ],
            # Tartışmalı 1271/1271-1272, mimar adı (Kölük bin Abdullah) ve kazı yılları tek cevaplı soruya KONULMADI!
            "sorular": [
                {
                    "id": "cifte-lit-q1",
                    "category": "kesfet",
                    "categoryLabel": "1. Tanıma & Kimlik",
                    "type": "quiz",
                    "title": "Diğer Adı ve İşlevi",
                    "prompt": "Çifte Minareli Medrese hangi bilimlerin öğretildiği bir eğitim kurumu olarak yapılmıştır?",
                    "options": [
                        "Dinî bilimler, hadis ilmi ve İslam hukuku",
                        "Yalnızca müzik ve tiyatro",
                        "Sadece denizcilik ve haritacılık",
                        "Askerî havacılık eğitimi",
                    ],
                    "answerIndex": 0,
                    "hints": ["Yapının diğer adlarından biri Dârü'l-Hadis (Hadis Okulu)'dir."],
                    "explanation": "Medrese dinî bilimlerin, hadis ilminin ve İslam hukukunun öğretilmesi için kurulmuştur.",
                    "kaynakRef": "Kültür Portalı; Akar (2021), s. 14",
                },
                {
                    "id": "cifte-lit-q2",
                    "category": "tarih",
                    "categoryLabel": "2. Yaptıran",
                    "type": "quiz",
                    "title": "Medreseyi Yaptıran Kişi",
                    "prompt": "Çifte Minareli Medrese kim tarafından yaptırılmıştır?",
                    "options": [
                        "Sahip Şemseddin Muhammed Cüveyni",
                        "Ahmed Şah",
                        "Mimar Sinan",
                        "Osman Hamdi Bey",
                    ],
                    "answerIndex": 0,
                    "hints": ["Diğer adlarından biri Vezir Şemseddin Medresesi'dir."],
                    "explanation": "13. yüzyılda İlhanlı veziri Sahip Şemseddin Muhammed Cüveyni tarafından yaptırılmıştır.",
                    "kaynakRef": "Ertuğrul (1993); Kültür Portalı",
                },
                {
                    "id": "cifte-lit-q3",
                    "category": "mimari",
                    "categoryLabel": "3. Malzeme ve Sanat",
                    "type": "quiz",
                    "title": "Mâ'kılî Yazı ve Malzeme",
                    "prompt": "Minarelerde firuze ve patlıcan moru renkli sırlı çinilerle oluşturulan köşeli yazı türüne ne ad verilir?",
                    "options": ["Mâ'kılî", "Karikatür", "Minyatür", "Vitray"],
                    "answerIndex": 0,
                    "hints": ["Harfleri düz ve köşeli biçimde düzenlenmiş geometrik yazı türüdür."],
                    "explanation": "Gök (2019) çalışmasına göre minarelerdeki tuğla ve çini geometrik yazı türü mâ'kılîdir.",
                    "kaynakRef": "Gök (2019), s. 211",
                },
                {
                    "id": "cifte-lit-q4",
                    "category": "deger",
                    "categoryLabel": "4. UNESCO ve Tescil",
                    "type": "quiz",
                    "title": "Koruma Statüsü",
                    "prompt": "Çifte Minareli Medrese 2014 yılında hangi başlık altında UNESCO Dünya Mirası Geçici Listesi'ne alınmıştır?",
                    "options": [
                        "Anadolu Selçuklu Medreseleri",
                        "Osmanlı Sarayları",
                        "Karadeniz Kaleleri",
                        "Antik Tiyatrolar",
                    ],
                    "answerIndex": 0,
                    "hints": ["Kayıt numarası 5907'dir ve Gök Medrese ile aynı listededir."],
                    "explanation": "2014 yılında 'Anadolu Selçuklu Medreseleri' başlığıyla UNESCO Dünya Mirası Geçici Listesi'ne dahil edilmiştir.",
                    "kaynakRef": "UNESCO Tentative Lists 5907; Kültür Portalı",
                },
                {
                    "id": "cifte-lit-q5",
                    "category": "koru",
                    "categoryLabel": "5. Mirası Koru",
                    "type": "scenario",
                    "title": "Özgün Çini ve Yazıları Korumak",
                    "prompt": "Araştırmalara göre bazı onarımlarda yazı ve çini süslemelerinin özgün biçimi bozulabilmiştir. Böyle bir tarihî eseri korumak için ne yapılmalıdır?",
                    "options": [
                        "Uzmanlar tarafından belgelenerek bilimsel restorasyon uygulanmalı, ziyaretçiler de çini ve taşlara dokunmamalıdır.",
                        "Eski çinilerin tamamı sökülüp yerine plastik kaplama yapılmalıdır.",
                        "Tarihî yapıların duvarlarına herkes yazı yazabilmelidir.",
                    ],
                    "answerIndex": 0,
                    "outcomes": [
                        "Çok doğru! Özgün doku ve yazıların korunması bilimsel onarım ve bilinçli ziyaretçiyle mümkündür.",
                        "Plastik kaplama tarihî eserin özgünlüğünü ve bilimsel değerini yok eder.",
                        "Duvarlara yazı yazmak tarihî mirasa kalıcı zarar verir.",
                    ],
                    "hints": ["Mirasımızı Koruyalım bölümünü hatırla."],
                    "explanation": "Özgün biçimi korumak için bilimsel restorasyon ilkelerine uyulması büyük önem taşır.",
                    "kaynakRef": "Gök (2019), s. 205; Kaynaş ve Dişli (2022), s. 213",
                },
            ],
            "kisaSesMetni": (
                "Sivas merkezde yer alan Çifte Minareli Medrese, on üçüncü yüzyılda yaptırılan ünlü bir hadis okuludur. "
                "Vezir Şemseddin Medresesi adıyla da bilinir. "
                "Günümüze ulaşan taş ön cephesinin ortasındaki taç kapı üzerinde, firuze ve mor çinili iki minare yükselir. "
                "Sivas'ın sembolü olan bu yapı, iki bin on dört yılında UNESCO Dünya Mirası Geçici Listesi'ne alındı. "
                "Ön cephedeki nişleri ve minare çinilerini dikkatle incele."
            ),
            "detayliSesMetni": (
                "Büyük bir giriş kapısının üzerinde iki görkemli minare yükselseydi nasıl görünürdü?\n\n"
                "İşte Sivas merkezde, Şifaiye Medresesi'nin hemen karşısında bulunan Çifte Minareli Medrese tam olarak böyle bir yapı.\n\n"
                "On üçüncü yüzyılda, Anadolu Selçuklu döneminde, İlhanlı veziri Sahip Şemseddin Muhammed Cüveyni tarafından yaptırıldı. "
                "Dârü'l-Hadis, yani Hadis Okulu adıyla da bilinen bu yerde dinî bilimler ve İslam hukuku öğretiliyordu.\n\n"
                "Kazılara göre eskiden açık avlulu, dört eyvanlı ve iki katlıydı. "
                "Bugün ise esas olarak otuz yedi buçuk metreyi aşan taş ön cephesi ayaktadır.\n\n"
                "Minarelerdeki firuze ve patlıcan moru çinilerle köşeli mâ'kılî yazılar işlenmiştir. "
                "Taç kapının güney nişinin üstünde ise beş kollu yıldızlı bir kabara bulunur.\n\n"
                "Bin dokuz yüz yetmiş yedide tescil edilen medrese, iki bin on dörtte UNESCO Dünya Mirası Geçici Listesi'ne alındı. "
                "Bu eşsiz çini ve taş işçiliğini koruyarak geleceğe taşımak hepimizin görevidir."
            ),
            "modelBilgiNoktalari": [
                {
                    "id": "cifte-tackapi",
                    "name": "Doğu Taç Kapısı",
                    "desc": "Kesme taş ve yer yer mermerden yapılmış anıtsal giriş kapısıdır. Bitkisel ve geometrik kabartmalarla süslenmiştir.",
                    "purpose": "Medresenin ana girişini oluşturur ve yapım kitabesini taşır.",
                    "artisticImportance": "Taç kapı üzerinde iki minare yükselmesi bakımından nadir örneklerdendir; en üstte Tevbe suresinin 122. ayeti yer alır.",
                    "normPos": [0.0, 0.24, 0.36],
                    "kind": "evidence",
                    "photoAvailable": True,
                },
                {
                    "id": "cifte-minareler",
                    "name": "Çifte Minareler ve Şerefeler",
                    "desc": "Taç kapı üzerindeki dikdörtgen kaidelerden yükselen silindirik tuğla gövdeli iki minaredir. Petek ve külah bölümleri sonradan yenilenmiştir.",
                    "purpose": "Yapıya anıtsal bir yükseklik kazandırarak Sivas'ın simgesi hâline gelmiştir.",
                    "artisticImportance": "Tuğla ile birlikte firuze ve patlıcan moru sırlı çiniler kullanılmıştır.",
                    "normPos": [-0.10, 0.82, 0.08],
                    "kind": "detail",
                    "photoAvailable": True,
                },
                {
                    "id": "cifte-yan-cephe",
                    "name": "Ön Cephe Nişleri, Pencereler ve Köşe Kuleleri",
                    "desc": "Taç kapının iki yanında simetrik olmayan düzenle yerleştirilmiş pencereler, duvar nişleri ve silindirik köşe yarım sütunları yer alır.",
                    "purpose": "37,54 metrelik cepheye ritim, ışık ve dayanıklılık kazandırır.",
                    "artisticImportance": "Kuzeydeki bir niş Konya İnce Minareli Medrese'nin küçük bir örneği gibi tasarlanmıştır.",
                    "normPos": [0.34, 0.22, 0.26],
                    "kind": "detail",
                    "photoAvailable": True,
                },
                {
                    "id": "cifte-arka-kufi",
                    "name": "Arka Cephe Kûfî Çini Panoları",
                    "desc": "Minare kaidelerinin arka yüzünde firuze çinili kare mâ'kılî yazı panoları yer alır. Alt kısımda ise 1960'lı yıllarda kazılan avlu temel izleri görülür.",
                    "purpose": "Yıkılan medrese bölümünün izlerini ve özgün yazı süslemelerini taşır.",
                    "artisticImportance": "Kuzey panoda Allah, güney panoda ise Muhammed, Ebubekir, Ömer, Osman ve Ali isimleri tespit edilmiştir.",
                    "normPos": [-0.10, 0.42, -0.18],
                    "kind": "inscription",
                    "photoAvailable": True,
                },
            ],
            "notNote": "Mevcut 3B model 10 gerçek fotoğraftan ölçülmüş ön cephe ve alçak kazı temellerini gösterir; yıkılmış olan dört eyvanlı asıl medrese bölümü yalnızca arkeolojik temel izleriyle temsil edilir.",
        }

    if mon_id == "sivas-ulu-camii":
        return {
            "alternatifAdlar": ["Cami-i Kebir"],
            "il": "Sivas",
            "ilce": "Merkez",
            "donem": "12. yüzyıl sonu (farklı görüş: 12. yüzyılın daha erken dönemi)",
            "beylik": "Anadolu Selçuklu (1196–1197 kitabesi) / Bazı araştırmacılara göre Danişmentliler",
            "yapimTarihi": "1196–1197 (Hicrî 593)",
            "alternatifYapimTarihleri": [
                "1196–1197 (H. 593) — 1955'te bulunan yapım kitabesine göre Kutbüddin Melikşah dönemi",
                "12. yüzyılın daha erken bölümü — mimari özelliklerine göre Danişmentliler dönemi görüşü",
            ],
            "yaptiranlar": [
                {"rol": "Kitabeye göre yaptıran", "ad": "Kızılarslan bin İbrahim (Kutbüddin Melikşah dönemi)"},
            ],
            "mimarlar": ["MEB tanıtımında Kul Ahi olarak belirtilmiştir (kitabe kaynaklı tartışmalar nedeniyle kesin ifade edilmez)"],
            "ustalar": [],
            "kimlikKarti": {
                "tamAd": "Sivas Ulu Camii",
                "alternatifAdlar": ["Cami-i Kebir"],
                "eserTuru": "Cami ve Mescit",
                "donem": "12. yüzyıl (Anadolu Selçuklu / Danişmentliler görüş ayrılığı)",
                "beylik": "Anadolu Selçuklu (kitabeye göre) veya Danişmentliler (bazı araştırmacılara göre)",
                "yapimTarihiGorusleri": "1196–1197 (kitabeye göre) veya 12. yüzyılın daha erken dönemi (Danişmentli görüşü)",
                "yaptiranlar": "Kızılarslan bin İbrahim (Kutbüddin Melikşah zamanı)",
                "mimar": "MEB tanıtımında Kul Ahi olarak belirtilmiştir",
                "ozgunMetin": sec("01"),
            },
            "konumBilgileri": {
                "il": "Sivas",
                "ilce": "Merkez",
                "mahalle": "Cami-i Kebir Mahallesi",
                "acikAdres": "Cami-i Kebir Mahallesi, Hoca Ahmet Yesevi Caddesi, 58040 Merkez/Sivas",
                "ozgunMetin": sec("02"),
            },
            "yapilisAmaci": {
                "ilkAmac": "İbadet amacıyla inşa edilmiş ve cami olarak kullanılmıştır.",
                "gecmisKullanimlar": ["Caminin avlusu ve son cemaat yeri Anadolu cami mimarisinin erken örnekleri arasındadır."],
                "ozgunMetin": sec("03"),
            },
            "mimariOzellikler": {
                "plan": "Doğu-batı yönünde dikdörtgen planlı, düz toprak damla (ilk yapımında) örtülü çok sütunlu cami",
                "olculer": "İç ölçüler: 54,70 × 33,70 metre • 50 taş taşıyıcı, 11 sahın, kuzeyde 3 giriş kapısı",
                "ustOrtu": "İlk yapımında ahşap kirişli düz toprak dam; günümüzde eğimli çatı örtüsü. Güneydoğuda sekizgen kaideli, tek şerefeli eğik tuğla minare.",
                "ozgunMetin": sec("04"),
            },
            "yapimMalzemeleri": {
                "malzemeler": ["Kesme taş (ana yapı)", "Tuğla (minare)", "Sırlı tuğla ve çiniler", "Ahşap kirişler (ilk örtü)"],
                "teknikler": ["Sivri kemerlerle bağlanan 50 taş taşıyıcı", "Çini kuşak ve kûfi yazı işçiliği"],
                "ozgunMetin": sec("05"),
            },
            "sanatsalOzellikler": {
                "ozet": "Giriş kapıları sadedir. 1955'te ortaya çıkarılan özgün mihrapta sekizgen ve kare geometrik desenler ile 7 sıra mukarnas vardır. Minarede çini kuşaklar ve kûfi yazı şeritleri bulunur.",
                "ozgunMetin": sec("06"),
            },
            "kitabeler": {
                "bulunduguBolum": "Yapım kitabesi (Sivas Müzesi'nde) ve 1213 tarihli minare kitabesi",
                "kitabeSayisi": 2,
                "yaziTuru": "Minarede kûfi yazı şeritleri",
                "not": "1955 kazısında bulunan 2 kitabeden yapım kitabesi 593 (1196–1197) yılını, ikincisi ise minarenin 1213'te eklendiğini gösterir. Belgede özgün kitabe metinlerinin farklı okumaları bulunduğundan tam metin/çeviri eklenmemiştir.",
                "ozgunMetin": sec("07"),
            },
            "tarihselOlaylar": {
                "kisiler": ["Kızılarslan bin İbrahim", "Kutbüddin Melikşah", "İhramcızade İsmail Hakkı Toprak (v. 2 Ağustos 1969, hazirede defnedilmiştir)"],
                "olaylar": [
                    "1213 yılında tuğla minare yapıya eklendi.",
                    "1525, 1955 ve 2005 yıllarında kapsamlı onarımlar gerçekleştirildi.",
                    "25 Temmuz 2025'te başlatılan restorasyonun 2027 yılı sonunda bitirilmesi hedeflenmektedir (25 Nisan 2026 tarihli açıklama).",
                ],
                "ozgunMetin": sec("08"),
            },
            "kulturelOnemi": {"ozgunMetin": sec("09")},
            "restorasyonlar": {
                "devamEdenCalisma": "25 Temmuz 2025'te başlayan restorasyonda 25 Nisan 2026 itibarıyla 50 taşıyıcıdan 30'u tamamlanmıştır; çalışmaların 2027 yılı sonunda bitirilmesi hedeflenmektedir (henüz tamamlanmamıştır).",
                "ozgunMetin": sec("10"),
            },
            "korumaStatusu": {
                "koruyucuKurumlar": ["T.C. Kültür ve Turizm Bakanlığı", "Vakıflar Genel Müdürlüğü"],
                "riskler": ["116 cm'lik minare eğimi (izleme ve koruma altında)", "Zaman içinde oluşan yapısal yıpranma"],
                "ozgunMetin": sec("11"),
            },
            "ozgunOzellikler": {"ozgunMetin": sec("12")},
            "ogrenciIcerigi": {
                "bolum1_taniyalim": {
                    "baslik": "Eseri Tanıyalım",
                    "metin": "Sivas Ulu Camii, Cami-i Kebir adıyla da bilinir ve Sivas merkezdeki en eski tarihî camilerdendir. 1955'te bulunan kitabeye göre 1196–1197 yıllarında Anadolu Selçuklu döneminde yaptırılmıştır. Ancak bazı araştırmacılar mimari özelliklerinden dolayı daha erken bir dönemde Danişmentliler tarafından yapıldığını kabul eder.",
                    "tarihNotu": "Kitabeye göre 1196–1197 (H. 593); bazı görüşlere göre 12. yüzyılın daha erken dönemi.",
                },
                "bolum2_mimari": {
                    "baslik": "Mimarisini Keşfedelim",
                    "metin": "Dikdörtgen planlı caminin iç ölçüleri 54,70 × 33,70 metredir. İçeride 50 taş taşıyıcı, kıbleye dik uzanan 11 uzun bölüm (sahın) oluşturur. Güneydoğudaki sekizgen kaideli tuğla minare ise 1213 yılında eklenmiştir ve sırlı tuğla, çini ile kûfi yazılarla süslenmiştir.",
                },
                "bolum3_gecmis": {
                    "baslik": "Geçmişe Yolculuk",
                    "metin": "Cami Osmanlı döneminde 1525'te, Cumhuriyet döneminde ise 1955 ve 2005'te onarılmıştır. 1955 onarımına İhramcızade İsmail Hakkı Toprak öncülük etmiş ve vefatında caminin haziresine defnedilmiştir. 25 Temmuz 2025'te başlayan yeni restorasyonun 2027 sonunda tamamlanması hedeflenmektedir.",
                },
                "bolum4_biliyorMuydun": {
                    "baslik": "Bunları Biliyor musun?",
                    "maddeler": [
                        "Güneydoğudaki eğik minare, düşey doğrultudan 116 santimetre eğiktir ve caminin günümüze ulaşan en eski özgün bölümüdür.",
                        "Geçmişte caminin müezzinleri vakıf gelirleriyle kuşlar için yem satın alıp karlı günlerde çatıya serpmiştir.",
                        "Camiye ait geleneksel kilim seccadelerinde koçboynuzu, saçbağı ve göz motifleri belgelenmiştir.",
                    ],
                },
                "bolum5_koruyalim": {
                    "baslik": "Mirasımızı Koruyalım",
                    "metin": "Sivas Ulu Camii, Kültür ve Turizm Bakanlığı ile Vakıflar Genel Müdürlüğü tarafından koruma altındadır. Yüzlerce yıllık eğik minaresinin ve taş taşıyıcılarının ayakta kalması için bilimsel restorasyon çalışmaları yürütülmektedir. Tarihî ibadet mekânlarında sessiz ve saygılı davranmalıyız.",
                },
            },
            "kisaTanitim": "Cami-i Kebir adıyla da bilinen Sivas Ulu Camii, 12. yüzyıldan kalma çok sütunlu bir tarihî camidir. 50 taş taşıyıcısı, 116 santimetre eğik tuğla minaresi ve kuşlara yem vakfıyla ünlüdür.",
            "hizliKesif": {
                "tanitim": "Cami-i Kebir adıyla da bilinen Sivas Ulu Camii, 12. yüzyıldan kalma çok sütunlu bir camidir. 116 santimetre eğik tuğla minaresi en eski özgün bölümüdür.",
                "ucOzellik": [
                    "50 taş taşıyıcısı ve 11 uzun sahınıyla Anadolu'nun erken dönem camisi",
                    "1213 tarihli, 116 cm eğik tuğla minarede çini ve kûfi yazılar",
                    "Kuşlara yem vakfı ve geleneksel kilim seccade kültürü",
                ],
                "ilgincBilgi": "Geçmişte caminin müezzinleri karlı kış günlerinde vakıf parasıyla kuşlara yem alıp caminin çatısına serpmiştir.",
                "gozlemGorevi": "3B modelde güneydoğudaki tuğla minareye dikkatlice bak: Eğik duruşunu ve sekizgen kaidesini fark edebiliyor musun?",
                "korumaMesaji": "Minarenin ve 50 taş taşıyıcının korunması için bilimsel restorasyon sürüyor; biz de esere zarar vermeden incelemeliyiz.",
            },
            "dikkatCekiciBilgiler": [
                "25 Nisan 2026 tarihli açıklamaya göre minare düşey doğrultudan 116 santimetre eğiktir.",
                "Geçmişte müezzinler vakıf gelirleriyle kuşlara yem alıp karlı günlerde çatıya serpmiştir.",
                "Camiye ait kilim seccadelerde koçboynuzu, saçbağı ve göz motifleri belgelenmiştir.",
                "1955'te ortaya çıkarılan özgün mihrapta 7 sıra mukarnas ve sekizgen-kare süslemeler vardır.",
            ],
            "kulturelMirasMesajlari": [
                "Sivas Ulu Camii'nin eğik tuğla minaresi, 1213'ten günümüze ulaşan en eski özgün bölümüdür ve özenle izlenip korunmaktadır.",
                "Kuşlara yem vakfı geleneği, atalarımızın tarihî eserleri canlılarla paylaşan merhametli kültürünü gösterir.",
                "Yürütülen bilimsel restorasyon çalışmalarına ve cami adabına saygı göstererek bu ortak mirası gelecek nesillere taşıyabiliriz.",
            ],
            "gozlemGorevleri": [
                {
                    "id": "ulucami-gozlem-1",
                    "tur": "Gözlem yapma",
                    "baslik": "Eğik Minareyi ve Kaidesini İncele",
                    "gorev": "3B modeli döndürerek güneydoğudaki tuğla minareyi bul. Eğimini, sekizgen kaidesini ve şerefe altındaki çini detaylarını incele.",
                    "modeldeGorulebilir": True,
                },
                {
                    "id": "ulucami-gozlem-2",
                    "tur": "Mimari ayrıntı bulma",
                    "baslik": "Ana Yapı ile Minarenin Malzeme Farkı",
                    "gorev": "Caminin kesme taş duvarları ile minarenin tuğla gövdesini karşılaştır. Renk ve doku farklarını fark ediyor musun?",
                    "modeldeGorulebilir": True,
                },
                {
                    "id": "ulucami-gozlem-3",
                    "tur": "Kültürel mirası koruma",
                    "baslik": "Kuşlara Yem Vakfı ve Yaşayan Miras",
                    "gorev": "Cami gibi yüzlerce yıllık bir yapının bugün hâlâ korunabilmesi ve merhamet geleneğini yaşatabilmesi için biz neler yapabiliriz?",
                    "modeldeGorulebilir": True,
                },
            ],
            "kesifEtkinlikleri": [
                "Minarenin eğik duruşunu farklı kamera açılarından gözlemle.",
                "Ana ibadet mekânının yatay dikdörtgen kütlesi ile kuzey girişlerini incele.",
                "Kuşlara yem vakfı geleneğini sınıf arkadaşlarınla paylaş.",
            ],
            # Tartışmalı Danişmentli vs Selçuklu tarihi, Kul Ahi atfı, A-646 tescil ve 1972 UNESCO tek cevaplı soruya KONULMADI!
            "sorular": [
                {
                    "id": "ulucami-lit-q1",
                    "category": "kesfet",
                    "categoryLabel": "1. Tanıma & Özgünlük",
                    "type": "quiz",
                    "title": "En Eski Özgün Bölüm",
                    "prompt": "25 Nisan 2026 tarihli restorasyon açıklamasında Sivas Ulu Camii'nin eğik minaresinin düşey doğrultudan ne kadar eğik olduğu belirtilmiştir?",
                    "options": ["116 santimetre", "12 santimetre", "5 metre", "25 metre"],
                    "answerIndex": 0,
                    "hints": ["Bir metreden biraz fazladır."],
                    "explanation": "Açıklamaya göre minare düşey doğrultudan 116 santimetre eğiktir ve yapının en eski özgün bölümüdür.",
                    "kaynakRef": "Anadolu Ajansı (25 Nisan 2026)",
                },
                {
                    "id": "ulucami-lit-q2",
                    "category": "mimari",
                    "categoryLabel": "2. İç Mekân Planı",
                    "type": "quiz",
                    "title": "Taşıyıcılar ve Sahınlar",
                    "prompt": "Sivas Ulu Camii'nin iç mekânında kaç taş taşıyıcı ve kaç sahın (uzun bölüm) bulunmaktadır?",
                    "options": [
                        "50 taş taşıyıcı ve 11 sahın",
                        "4 taş taşıyıcı ve 2 sahın",
                        "12 taş taşıyıcı ve 3 sahın",
                        "100 taş taşıyıcı ve 20 sahın",
                    ],
                    "answerIndex": 0,
                    "hints": ["Çok sütunlu erken dönem cami planına sahiptir."],
                    "explanation": "İç mekân 50 taş taşıyıcının sivri kemerlerle bağlanmasıyla 11 sahına ayrılmıştır.",
                    "kaynakRef": "MEB Okul Dışı Öğrenme; Sivas Kültür Rotası",
                },
                {
                    "id": "ulucami-lit-q3",
                    "category": "deger",
                    "categoryLabel": "3. Kültürel Gelenek",
                    "type": "quiz",
                    "title": "Kuşlara Yem Geleneği",
                    "prompt": "Geçmişte Sivas Ulu Camii'nin müezzinleri vakıf gelirleriyle karlı günlerde ne yapmışlardır?",
                    "options": [
                        "Kuşlar için yem alıp caminin çatısına serpmişlerdir.",
                        "Caminin kapılarını bütün kış kapatmışlardır.",
                        "Minareyi tamamen beyaza boyamışlardır.",
                        "Avluya demir çit örmüşlerdir.",
                    ],
                    "answerIndex": 0,
                    "hints": ["Vakıf kültüründeki canlılara merhamet örneğini hatırla."],
                    "explanation": "Üçer (1996) çalışmasında Sivas'ta Kuşlara Yem Vakfı ve çatıya yem serpme geleneği aktarılmıştır.",
                    "kaynakRef": "Üçer (1996), s. 223",
                },
                {
                    "id": "ulucami-lit-q4",
                    "category": "tarih",
                    "categoryLabel": "4. Restorasyon ve Kişiler",
                    "type": "quiz",
                    "title": "1955 Onarımına Öncülük",
                    "prompt": "Caminin onarılmasına öncülük eden ve vefatında caminin haziresine defnedilen kişi kimdir?",
                    "options": [
                        "İhramcızade İsmail Hakkı Toprak",
                        "Kaluyan el-Konevi",
                        "Osman Hamdi Bey",
                        "Hattat Mehmed",
                    ],
                    "answerIndex": 0,
                    "hints": ["2 Ağustos 1969 tarihinde vefat etmiştir."],
                    "explanation": "İhramcızade İsmail Hakkı Toprak caminin tamirine öncülük etmiş ve hazireye defnedilmiştir.",
                    "kaynakRef": "Öngören (2012), TDV İslâm Ansiklopedisi",
                },
                {
                    "id": "ulucami-lit-q5",
                    "category": "koru",
                    "categoryLabel": "5. Mirası Koru",
                    "type": "scenario",
                    "title": "Eski Bir Caminin Onarım Süreci",
                    "prompt": "2025 yılında başlayan ve 2027 sonunda bitirilmesi hedeflenen kapsamlı restorasyonda nasıl bir tutum sergilenmelidir?",
                    "options": [
                        "Uzmanların çalışmasına saygı duyulmalı, güvenlik uyarılarına uyulmalı ve yapıya zarar verecek davranışlardan kaçınılmalıdır.",
                        "Restorasyon alanına girip taşlara dokunulmalıdır.",
                        "Eğik minare tarihî değeri gözetilmeden yıkılıp yeniden yapılmalıdır.",
                    ],
                    "answerIndex": 0,
                    "outcomes": [
                        "Harika! Bilimsel restorasyona ve güvenlik kurallarına uymak ortak mirasımızı korur.",
                        "Çalışma alanına girmek hem tehlikelidir hem de tarihî dokuya zarar verebilir.",
                        "1213 tarihli minare caminin en eski özgün bölümüdür; yıkılamaz, özenle korunmalıdır.",
                    ],
                    "hints": ["Restorasyon henüz devam etmektedir; koruma bilinciyle düşün."],
                    "explanation": "Kültür ve Turizm Bakanlığı ile Vakıflar Genel Müdürlüğü korumayı bilimsel ilkelerle yürütür.",
                    "kaynakRef": "Anadolu Ajansı (25 Nisan 2026); Küre Ansiklopedi",
                },
            ],
            "kisaSesMetni": (
                "Cami-i Kebir adıyla da bilinen Sivas Ulu Camii, on ikinci yüzyıldan günümüze ulaşan en önemli camilerden biridir. "
                "İçinde elli taş taşıyıcı ve on bir uzun bölüm bulunur. "
                "Güneydoğusundaki eğik tuğla minaresi bin iki yüz on üç yılında eklenmiştir. "
                "Geçmişte karlı günlerde çatısına kuşlar için yem serpilen bu tarihî cami, günümüzde bilimsel restorasyonla korunmaktadır."
            ),
            "detayliSesMetni": (
                "Yüz on altı santimetre eğik olduğu hâlde yüzyıllardır ayakta duran bir minare gördün mü?\n\n"
                "Sivas merkezde yer alan Sivas Ulu Camii, yani Cami-i Kebir, Anadolu'nun erken dönem Türk camilerinden biridir.\n\n"
                "Bin dokuz yüz elli beş yılında bulunan kitabeye göre bin yüz doksan altı ile doksan yedi yıllarında yapılmıştır. "
                "Bazı araştırmacılar ise mimari özelliklerinden dolayı Danişmentliler döneminde daha erken inşa edildiğini düşünür.\n\n"
                "Dikdörtgen planlı caminin içinde elli taş taşıyıcı ve on bir uzun bölüm, yani sahın bulunur. "
                "Bin iki yüz on üç yılında eklenen tuğla minaresi, çini süslemeleri ve kûfi yazılarıyla yapının en eski özgün bölümüdür.\n\n"
                "Geçmişte caminin müezzinleri vakıf gelirleriyle karlı günlerde çatıya kuşlar için yem serperdi.\n\n"
                "İki bin yirmi beş yılında başlayan kapsamlı restorasyonun iki bin yirmi yedi sonunda bitirilmesi hedeflenmektedir. "
                "Bu değerli mirası saygıyla korumak hepimizin sorumluluğudur."
            ),
            "modelBilgiNoktalari": [
                {
                    "id": "ulucami-egik-minare",
                    "name": "1213 Tarihli Eğik Tuğla Minare",
                    "desc": "Güneydoğu köşede yükselen silindirik tuğla minare, düşey doğrultudan 116 cm eğiktir ve tek şerefelidir.",
                    "purpose": "Ezan okunan ve caminin günümüze ulaşan en eski özgün bölümüdür.",
                    "artisticImportance": "Tuğla gövdesinde ve şerefe altında firuze çiniler ve kûfi yazı şeritleri yer alır.",
                    "normPos": [0.41, 0.71, -0.35],
                    "kind": "evidence",
                    "photoAvailable": True,
                },
                {
                    "id": "ulucami-minare-kaide",
                    "name": "Sekizgen Minare Kaidesi",
                    "desc": "Tuğla örgülü sekizgen kaide üzerinde silindirik minare gövdesi yükselir.",
                    "purpose": "Minare gövdesini taşır ve zemine sağlam biçimde aktarır.",
                    "artisticImportance": "Sırlı tuğla ve çini süslemeleriyle erken dönem Anadolu Türk sanatını yansıtır.",
                    "normPos": [0.41, 0.14, -0.38],
                    "kind": "detail",
                    "photoAvailable": True,
                },
                {
                    "id": "ulucami-kuzey-giris",
                    "name": "Kuzey Avlu Giriş Cephesi",
                    "desc": "Avludan ibadet alanına açılan sade biçimli giriş kapıları ve sivri kemerli pencereler yer alır.",
                    "purpose": "Cemaatin avludan ve son cemaat yerinden ibadet alanına girişini sağlar.",
                    "artisticImportance": "Sade kapı düzenlemesi ve avlulu planıyla erken dönem Anadolu cami mimarisini temsil eder.",
                    "normPos": [0.32, 0.10, 0.48],
                    "kind": "detail",
                    "photoAvailable": True,
                },
                {
                    "id": "ulucami-tas-duvar",
                    "name": "Kesme Taş Cephe ve Pencereler",
                    "desc": "Yatay dikdörtgen kütlenin kesme taş duvarları ve kemerli pencereleridir.",
                    "purpose": "54,70 × 33,70 metrelik ibadet alanını dış etkenlerden korur ve aydınlatır.",
                    "artisticImportance": "Ana yapının kesme taş örgüsü, minarenin tuğla dokusuyla güçlü bir malzeme karşıtlığı oluşturur.",
                    "normPos": [-0.26, 0.12, 0.48],
                    "kind": "detail",
                    "photoAvailable": True,
                },
            ],
            "notNote": "50 taş taşıyıcı ve 1955'te ortaya çıkarılan özgün mihrap mevcut kapalı dış kabuk 3B modelin içinde bulunduğundan dışarıdan model noktası konulmamış, bilgi metninde açıklanmıştır.",
        }

    if mon_id == "gok-medrese":
        return {
            "alternatifAdlar": ["Sâhibiye Medresesi"],
            "il": "Sivas",
            "ilce": "Merkez",
            "donem": "13. yüzyıl (Anadolu Selçuklu Devleti)",
            "beylik": "Anadolu Selçuklu Devleti (Sultan III. Gıyaseddin Keyhüsrev dönemi)",
            "yapimTarihi": "Ağustos 1271 (Hicrî 670)",
            "alternatifYapimTarihleri": [],
            "yaptiranlar": [
                {"rol": "Banisi", "ad": "Vezir Sahip Ata Fahreddin Ali"},
            ],
            "mimarlar": ["Konyalı Kaluyan (Kaluyan el-Konevi)"],
            "ustalar": [],
            "kimlikKarti": {
                "tamAd": "Gök Medrese Vakıf Müzesi",
                "alternatifAdlar": ["Sâhibiye Medresesi"],
                "eserTuru": "Medrese",
                "donem": "13. yüzyıl (Anadolu Selçuklu Devleti)",
                "beylik": "Anadolu Selçuklu Devleti — Sultan III. Gıyaseddin Keyhüsrev dönemi",
                "yapimTarihiGorusleri": "Ağustos 1271 (Hicrî 670)",
                "yaptiranlar": "Vezir Sahip Ata Fahreddin Ali",
                "mimar": "Konyalı Kaluyan (Kaluyan el-Konevi)",
                "ozgunMetin": sec("01"),
            },
            "konumBilgileri": {
                "il": "Sivas",
                "ilce": "Merkez",
                "mahalle": "Gökmedrese Mahallesi",
                "acikAdres": "Gökmedrese Mahallesi, Gökmedrese Caddesi No: 1, Merkez/Sivas",
                "ozgunMetin": sec("02"),
            },
            "yapilisAmaci": {
                "ilkAmac": "İslam hukuku (fıkıh) ve din eğitimi vermek amacıyla kurulmuştur.",
                "gecmisKullanimlar": [
                    "Daha sonraki dönemlerde astronomi, kimya ve matematik dersleri de verilmiştir.",
                    "Osmanlı döneminde eğitim ve vakıf kurumu olarak faaliyet göstermeye devam etmiştir.",
                    "1926 yılında bir süre İmam ve Hatip Okulu olarak kullanılmıştır.",
                    "20. yüzyılda Sivas Müzesi olarak hizmet vermiştir (başlangıç yılı kaynaklarda 1926 veya 1934 olarak farklı verilir).",
                    "2021 yılında Gök Medrese Vakıf Müzesi olarak ziyarete açılmıştır.",
                ],
                "ozgunMetin": sec("03"),
            },
            "mimariOzellikler": {
                "plan": "Dikdörtgen planlı, açık avlulu, dört eyvanlı ve kaynaklarda iki katlı olarak tanımlanan medrese",
                "olculer": "Ön cephe genişliği: 31,25 m (taç kapı ~1/3) • Avlu: 24,25 × 14,50 m",
                "katSayisi": "Kaynaklarda 2 katlı olarak tanımlanmıştır (kesin oda sayısı kaynaklarda farklı olduğundan yazılmamıştır)",
                "tackapiSayisi": 1,
                "tackapilar": ["Beyaz mermer ön taç kapı (iki yanında minareler ve solunda üç lüleli kitabeli çeşme)"],
                "disCephe": "Köşelerde destek kuleleri, süslemeli pencereler ve sol yanda üç su çıkışlı çeşme.",
                "ozgunMetin": sec("04"),
            },
            "yapimMalzemeleri": {
                "malzemeler": ["Kesme taş", "Beyaz mermer (taç kapı)", "Tuğla", "Firuze ve mor çiniler"],
                "teknikler": ["Çini kaplama", "Mescit kubbesinde tuğla ve çini mozaik birlikte"],
                "ozgunMetin": sec("05"),
            },
            "sanatsalOzellikler": {
                "ozet": "Taç kapıda bitkisel ve geometrik süslemeler, sekiz köşeli yıldızlar, nar-kuş-çift başlı yırtıcı kuşlu hayat ağacı motifleri ve 14 sıra mukarnas. Minarelerde firuze ve mor çinilerle kıvrımlı dallar ve rumi motifleri.",
                "yorumNotu": "Kifayet Özkul hayat ağacını barış, bereket, bilim, güç ve sonsuzlukla; Fatih Semerci ise kapı köşelerindeki koç, tilki, boğa, ördek, at, kuş, aslan, yılan ve fil başlarının burçları temsil etmiş olabileceğini yorumlamıştır (kesin tarihsel hüküm değil, araştırmacı yorumlarıdır).",
                "ozgunMetin": sec("06"),
            },
            "kitabeler": {
                "bulunduguBolum": "Taç kapı, küçük sütun üstündeki iki pano, mescit mihrabı ve kubbe altı",
                "yaziTuru": "Mescit mihrabında kûfi yazı (Âyetel Kürsî)",
                "not": "Yapım kitabesinde Sultan III. Gıyaseddin Keyhüsrev, Sahip Ata ve 670 (1271) yılı yer alır. İki panoda mimar Kaluyan el-Konevi'nin adı yazılıdır. Kemer çevresinde Bakara suresi 285–286. ayetleri, mescit kubbesinde üç hadis rivayeti ve güney pencere üstünde 'Yerlerin en faziletlisi camilerdir.' ifadesi bulunur.",
                "ozgunMetin": sec("07"),
            },
            "tarihselOlaylar": {
                "kisiler": ["Sahip Ata Fahreddin Ali", "Konyalı Kaluyan", "Kutbüddin Şirazi (müderris — astronomi ve matematik)", "Müftü Sarı Hatipzade ve Seyyid Abdullah (Osmanlı dönemi onarımı)", "Vali Reşit Akif Paşa (1904 onarımı)"],
                "olaylar": [
                    "Vakfiyesinde bir müderris, iki yardımcı öğretmen ve yirmi öğrenci öngörülmüştür.",
                    "1824 depreminde medrese büyük hasar görmüş ve ana eyvanı yıkılmıştır.",
                    "2014–2020 restorasyonunun ardından 2021'de Vakıf Müzesi olarak açılmıştır.",
                ],
                "ozgunMetin": sec("08"),
            },
            "kulturelOnemi": {"ozgunMetin": sec("09")},
            "restorasyonlar": {
                "yenidenAcilisTarihi": "2021 (Vakıf Müzesi olarak)",
                "gunumuzeUlasmayan": "Medreseyle birlikte yapılan aşevi (Dar-ı Ziyafe) günümüze ulaşmamıştır; 1824 depreminde ana eyvan yıkılmıştır.",
                "ozgunMetin": sec("10"),
            },
            "korumaStatusu": {
                "unescoYili": 2014,
                "unescoKayitNo": "5907",
                "unescoDurumu": "UNESCO Dünya Mirası Geçici Listesi — Anadolu Selçuklu Medreseleri",
                "tescilTarihi": "8 Temmuz 1977",
                "tescilKararNo": "A-646",
                "koruyucuKurumlar": ["Vakıflar Genel Müdürlüğü (mülkiyet)"],
                "riskler": ["Özgün çini ve süslemelerdeki bozulmalar (2022 tarihli değerlendirme)"],
                "ozgunMetin": sec("11"),
            },
            "ozgunOzellikler": {"ozgunMetin": sec("12")},
            "ogrenciIcerigi": {
                "bolum1_taniyalim": {
                    "baslik": "Eseri Tanıyalım",
                    "metin": "Gök Medrese, Sâhibiye Medresesi adıyla da bilinir ve adını gök mavisi ile firuze çinilerinden almıştır. Ağustos 1271'de Anadolu Selçuklu veziri Sahip Ata Fahreddin Ali tarafından yaptırılmıştır. Mimarı Konyalı Kaluyan'dır (Kaluyan el-Konevi). Günümüzde Vakıf Müzesi olarak ziyarete açıktır.",
                    "tarihNotu": "Ağustos 1271 (Hicrî 670).",
                },
                "bolum2_mimari": {
                    "baslik": "Mimarisini Keşfedelim",
                    "metin": "Açık avlulu, dört eyvanlı ve iki katlı plandaki medresenin 24,25 × 14,50 metrelik bir avlusu vardır. Beyaz mermer taç kapısı 31,25 metrelik ön cephenin yaklaşık üçte birini kaplar. Taç kapının iki yanında çinili minareler, solunda ise üç su çıkışlı kitabeli bir çeşme yer alır.",
                },
                "bolum3_gecmis": {
                    "baslik": "Geçmişe Yolculuk",
                    "metin": "Başlangıçta fıkıh ve din eğitimi verilen medresede sonraları astronomi, kimya ve matematik de okutuldu; ünlü bilgin Kutbüddin Şirazi burada müderrislik yaptı. 1824 depreminde ana eyvanı yıkılan yapı 1904'te ve 2014–2020 yıllarında onarıldı. 20. yüzyılda bir süre Sivas Müzesi olarak hizmet verdikten sonra 2021'de Vakıf Müzesi olarak açıldı.",
                },
                "bolum4_biliyorMuydun": {
                    "baslik": "Bunları Biliyor musun?",
                    "maddeler": [
                        "Mermer taç kapısının üst bölümü, bal peteğini andıran 14 sıra mukarnasla süslenmiştir.",
                        "Kapının üst köşelerinde koç, tilki, boğa, ördek, at, kuş, aslan, yılan ve fil başları bulunur; bir araştırmacı bunların burçları simgelemiş olabileceğini belirtmiştir.",
                        "Vakfiyesine göre medresede 1 müderris, 2 yardımcı öğretmen ve 20 öğrencinin bulunması öngörülmüştür.",
                    ],
                },
                "bolum5_koruyalim": {
                    "baslik": "Mirasımızı Koruyalım",
                    "metin": "8 Temmuz 1977'de A-646 kararıyla tescil edilen Gök Medrese, 15 Nisan 2014'te 'Anadolu Selçuklu Medreseleri' başlığıyla UNESCO Dünya Mirası Geçici Listesi'ne alındı. 2022 araştırmasına göre bütünlüğünü korusa da özgün süslemelerde bozulmalar vardır; dikkatle ve dokunmadan incelemeliyiz.",
                },
            },
            "kisaTanitim": "Adını gök mavisi ve firuze çinilerinden alan Gök Medrese, Ağustos 1271'de yaptırılmıştır. Mermer taç kapısı, 14 sıra mukarnası ve hayvan başı kabartmalarıyla UNESCO Geçici Listesi'ndedir.",
            "hizliKesif": {
                "tanitim": "Adını firuze çinilerinden alan Gök Medrese, Ağustos 1271'de yaptırılan ünlü bir Selçuklu eğitim yapısıdır. Bugün Vakıf Müzesi olarak ziyarete açıktır.",
                "ucOzellik": [
                    "Mimar Konyalı Kaluyan'ın eseri olan beyaz mermer taç kapılı medrese",
                    "14 sıra mukarnas, hayat ağacı ve hayvan başı kabartmaları",
                    "Astronomi ve matematik bilgini Kutbüddin Şirazi'nin ders verdiği okul",
                ],
                "ilgincBilgi": "Taç kapının üst köşelerindeki koç, tilki, boğa, ördek, at, kuş, aslan, yılan ve fil başlarının burçları simgelemiş olabileceği araştırılmıştır.",
                "gozlemGorevi": "Tarihî bir medreseyi gezerken taç kapıdaki mermer taş işçiliğini ve minarelerdeki firuze-mor çinileri karşılaştır.",
                "korumaMesaji": "2022 araştırmasında özgün süslemelerde bozulmalar gözlendi; bu çini ve mermer eserleri dokunmadan korumalıyız.",
            },
            "dikkatCekiciBilgiler": [
                "Mermer taç kapının üst bölümünde bal peteğini andıran 14 sıra mukarnas vardır.",
                "Kapının üst köşelerinde 9 farklı hayvan başı (koç, tilki, boğa, ördek, at, kuş, aslan, yılan, fil) kabartması yer alır.",
                "Taç kapı kemerinin çevresinde Bakara suresinin 285. ve 286. ayetleri yazılıdır.",
                "Vakfiyesinde 1 müderris, 2 yardımcı öğretmen ve 20 öğrenci öngörülmüştür.",
            ],
            "kulturelMirasMesajlari": [
                "Gök Medrese'nin firuze çinileri ve beyaz mermer işçiliği 1271'den günümüze kalan çok özel bir sanat mirasıdır.",
                "Bir zamanlar bilginlerin ders verdiği bu yapı bugün Vakıf Müzesi olarak yaşamaya devam etmektedir; onu ziyaret ederken müze kurallarına uymalıyız.",
                "Depremler ve zamanla oluşan süsleme bozulmalarına karşı bilimsel koruma çalışmaları ve ziyaretçi duyarlılığı büyük önem taşır.",
            ],
            "gozlemGorevleri": [
                {
                    "id": "gokmedrese-gozlem-1",
                    "tur": "Gözlem yapma",
                    "baslik": "Taç Kapıdaki Motifleri Listele",
                    "gorev": "Gök Medrese'nin bilgi ve fotoğraflarında yer alan hayat ağacı, sekiz köşeli yıldız ve hayvan başı motiflerinden hangilerini bulabiliyorsun?",
                    "modeldeGorulebilir": False,
                },
                {
                    "id": "gokmedrese-gozlem-2",
                    "tur": "Mimari ayrıntı bulma",
                    "baslik": "Medrese Bölümlerini Eşleştir",
                    "gorev": "Girişin sağındaki mescit, solundaki darülkurra ve dışarıdaki üç çıkışlı çeşmenin günlük hayattaki işlevlerini defterine yaz.",
                    "modeldeGorulebilir": False,
                },
                {
                    "id": "gokmedrese-gozlem-3",
                    "tur": "Kültürel mirası koruma",
                    "baslik": "Müze Olarak Yaşayan Miras",
                    "gorev": "Eski bir medresenin 2021'de Vakıf Müzesi olarak yeniden açılması kültürel mirasın korunmasına nasıl katkı sağlar?",
                    "modeldeGorulebilir": False,
                },
            ],
            "kesifEtkinlikleri": [
                "Hayat ağacı motifinde nar, kuş ve çift başlı yırtıcı kuş figürlerini ayırt et.",
                "Vakfiyede öngörülen 1 müderris, 2 yardımcı öğretmen ve 20 öğrenci sayısını incele.",
                "Gök Medrese ile Çifte Minareli Medrese'yi yapım tarihi, malzeme ve çini renkleri bakımından karşılaştır.",
            ],
            # Tartışmalı eski müze başlangıç yılı (1926 vs 1934) ve kesin olmayan oda sayısı tek cevaplı soruya KONULMADI!
            "sorular": [
                {
                    "id": "gokmedrese-lit-q1",
                    "category": "kesfet",
                    "categoryLabel": "1. Kimlik & İsim",
                    "type": "quiz",
                    "title": "Adının Kaynağı",
                    "prompt": "Sâhibiye Medresesi adıyla da bilinen Gök Medrese adını nereden almıştır?",
                    "options": [
                        "Gök mavisi ve firuze renkli çinilerinden",
                        "Yalnızca çatısının renginden",
                        "Bir gölün kıyısında kurulmasından",
                        "Gökyüzündeki bir yıldızın adından",
                    ],
                    "answerIndex": 0,
                    "hints": ["Minarelerindeki parlak mavi-turkuaz çinileri düşün."],
                    "explanation": "Eser, adını gök mavisi ve firuze renkli çinilerinden almıştır.",
                    "kaynakRef": "TDV İslâm Ansiklopedisi — Gökmedrese",
                },
                {
                    "id": "gokmedrese-lit-q2",
                    "category": "tarih",
                    "categoryLabel": "2. Mimar & Yaptıran",
                    "type": "quiz",
                    "title": "Gök Medrese'nin Mimarı",
                    "prompt": "Taç kapı yanındaki iki yazı panosunda adı belirtilen Gök Medrese mimarı kimdir?",
                    "options": [
                        "Konyalı Kaluyan (Kaluyan el-Konevi)",
                        "Mimar Sinan",
                        "Ahlatlı Hürrem Şah",
                        "Tiflisli Ahmed",
                    ],
                    "answerIndex": 0,
                    "hints": ["Konyalı bir Selçuklu ustasıdır."],
                    "explanation": "Küçük sütunlar üstündeki iki panoda yapının Konyalı usta Kaluyan'ın eseri olduğu yazılıdır.",
                    "kaynakRef": "Şahin (2006), s. 147; TDV — Gökmedrese",
                },
                {
                    "id": "gokmedrese-lit-q3",
                    "category": "deger",
                    "categoryLabel": "3. Eğitim ve Bilim",
                    "type": "quiz",
                    "title": "Medresedeki Bilgin",
                    "prompt": "Matematik ve astronomi çalışmalarıyla tanınıp Gök Medrese'de müderrislik (öğretmenlik) yapan bilgin kimdir?",
                    "options": [
                        "Kutbüddin Şirazi",
                        "Osman Hamdi Bey",
                        "İhramcızade İsmail Hakkı Toprak",
                        "Reşit Akif Paşa",
                    ],
                    "answerIndex": 0,
                    "hints": ["VGM resmî tanıtım kaydında adı geçen bilim insanıdır."],
                    "explanation": "Matematik ve astronomi çalışmalarıyla tanınan Kutbüddin Şirazi burada müderrislik yapmıştır.",
                    "kaynakRef": "Vakıflar Genel Müdürlüğü",
                },
                {
                    "id": "gokmedrese-lit-q4",
                    "category": "mimari",
                    "categoryLabel": "4. Taç Kapı Sanatı",
                    "type": "quiz",
                    "title": "Mukarnas Sırası",
                    "prompt": "Gök Medrese'nin beyaz mermer taç kapısının üst bölümü kaç sıra mukarnasla süslenmiştir?",
                    "options": ["14 sıra", "3 sıra", "2 sıra", "40 sıra"],
                    "answerIndex": 0,
                    "hints": ["Bal peteğini andıran kademeli taş süslemelerin sayısını hatırla."],
                    "explanation": "Semerci (2017) araştırmasına göre taç kapının üst bölümünde 14 sıra mukarnas bulunur.",
                    "kaynakRef": "Semerci (2017), s. 317",
                },
                {
                    "id": "gokmedrese-lit-q5",
                    "category": "koru",
                    "categoryLabel": "5. Mirası Koru",
                    "type": "scenario",
                    "title": "Bozulmaya Başlayan Çini ve Süslemeler",
                    "prompt": "2022 tarihli bilimsel değerlendirmeye göre Gök Medrese genel bütünlüğünü korusa da özgün süslemelerinde bozulmalar vardır. Ziyaretçi olarak ne yapmalısın?",
                    "options": [
                        "Çinilere ve mermer kabartmalara dokunmadan incelemeli, müze kurallarına uymalıyım.",
                        "Dökülen bir çini parçasını hatıra olarak yanıma almalıyım.",
                        "Taç kapıdaki kabartmalara yaslanarak fotoğraf çekilmeliyim.",
                    ],
                    "answerIndex": 0,
                    "outcomes": [
                        "Harika! Kurallara uymak ve dokunmadan incelemek 1271 tarihli özgün dokuyu korur.",
                        "Tarihî eserden parça almak mirasa ciddi zarar verir ve yasaktır.",
                        "Kabartmalara yaslanmak hassas taş ve mermer işçiliğini aşındırır.",
                    ],
                    "hints": ["Mirasımızı Koruyalım bölümünü hatırla."],
                    "explanation": "Konak (2022) çalışması özgün çini ve süslemelerin korunma durumuna dikkat çekmektedir.",
                    "kaynakRef": "Konak (2022), Öz",
                },
            ],
            "kisaSesMetni": (
                "Adını gök mavisi ve firuze çinilerinden alan Gök Medrese, bin iki yüz yetmiş bir yılında Sivas'ta yaptırıldı. "
                "Sâhibiye Medresesi olarak da bilinir. "
                "Beyaz mermer taç kapısı, on dört sıra mukarnası ve hayvan başı kabartmalarıyla çok dikkat çekicidir. "
                "Bugün Vakıf Müzesi olarak ziyaret edilen bu eşsiz yapı, UNESCO Dünya Mirası Geçici Listesi'nde yer alıyor."
            ),
            "detayliSesMetni": (
                "Gök mavisi çinilerle süslü bir okulun yüzlerce yıl önce nasıl bir bilim yuvası olduğunu merak ediyor musun?\n\n"
                "Sivas merkezdeki Gök Medrese, diğer adıyla Sâhibiye Medresesi, ağustos bin iki yüz yetmiş birde vezir Sahip Ata Fahreddin Ali tarafından yaptırıldı. "
                "Mimarı Konyalı Kaluyan'dır.\n\n"
                "Başlangıçta fıkıh ve din eğitimi verilen medresede zamanla astronomi, kimya ve matematik dersleri de okutuldu. "
                "Ünlü bilgin Kutbüddin Şirazi burada öğretmenlik yaptı.\n\n"
                "Beyaz mermer taç kapısında on dört sıra mukarnas, hayat ağacı motifleri ve dokuz farklı hayvan başı kabartması bulunur. "
                "Bir araştırmacı bu hayvan başlarının burçları simgelemiş olabileceğini düşünmektedir.\n\n"
                "Bin sekiz yüz yirmi dört depreminde zarar gören yapı, çeşitli onarımlardan sonra iki bin yirmi birde Vakıf Müzesi olarak açıldı. "
                "İki bin on dörtte UNESCO Dünya Mirası Geçici Listesi'ne alınan bu eseri koruyarak geleceğe taşımalıyız."
            ),
            # Henüz 3B GLB modeli mevcut olmadığı için uydurma model noktası EKLENMEDİ!
            "modelBilgiNoktalari": [],
            "notNote": "Gök Medrese Vakıf Müzesi için henüz 3B GLB modeli oluşturulmadığından model üzerinde etkileşim noktası tanımlanmamıştır; başka bir eserin modeli kesinlikle atanmamıştır.",
        }

    # Diğer 34 gelecek DOCX için genel otomatik taslak üretici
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
