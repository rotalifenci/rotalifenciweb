const assert = require("assert");
const fs = require("fs");
const path = require("path");
const parser = require("../scripts/tubitak_source_parser.js");

function run() {
  console.log("🧪 TÜBİTAK KAYNAK EŞLEŞTİRME, AKTARIM & İDEMPOTANS BİRİM TESTLERİ BAŞLIYOR...\n");

  const p1Criteria = Array.from({ length: 17 }, (_, i) => ({
    key: `c${i + 1}_crit`,
    title: `${i + 1}. Kriter`
  }));

  // TEST 1: All numbering variants ("1-", "2 -", "3.", "4–", "5)", "6:", "7https://", "8 https://", "9\nhttps://")
  console.log("1. Tüm numaralandırma biçimleri (1-, 2 -, 3., 4–, 5), 6:, 7https://, 8 https://, 9\\nURL):");
  const multiFormat = [
    "1-https://example.com/1",
    "2 -https://example.com/2",
    "3. https://example.com/3",
    "4–https://example.com/4",
    "5) https://example.com/5",
    "6: https://example.com/6",
    "7https://example.com/7",
    "8  https://example.com/8",
    "9",
    "https://example.com/9"
  ].join("\n");
  const r1 = parser.parseNumberedBulkSources(multiFormat, p1Criteria);
  assert.strictEqual(r1.status, "parsed");
  assert.strictEqual(r1.migratedCount, 9);
  assert.strictEqual(r1.emptyCriteriaCount, 8);
  for (let i = 1; i <= 9; i++) {
    assert.strictEqual(r1.byNumber[i], `https://example.com/${i}`);
    assert.strictEqual(r1.byCriterionKey[`c${i}_crit`], `https://example.com/${i}`);
  }
  for (let i = 10; i <= 17; i++) {
    assert.strictEqual(r1.byNumber[i], undefined, `Kriter #${i} boş kalmalıdır`);
  }
  console.log("   ✅ Başarılı!\n");

  // TEST 2: Empty markers & missing numbers MUST stay empty (NEVER fabricate/borrow)
  console.log("2. Eksik kaynak ve boş işaretleyicilerin (6-, 13, yok., ?, bilinmiyor) boş kalması:");
  const emptyMarkers = [
    "1-https://kulturportali.gov.tr/a",
    "2yok.",
    "3-",
    "4?",
    "5   ?",
    "6bilinmiyor",
    "7bilnmiyor?",
    "8",
    "9-https://sivas.bel.tr/b"
  ].join("\n");
  const r2 = parser.parseNumberedBulkSources(emptyMarkers, p1Criteria);
  assert.strictEqual(r2.status, "parsed");
  assert.strictEqual(r2.migratedCount, 2);
  assert.strictEqual(r2.byNumber[1], "https://kulturportali.gov.tr/a");
  assert.strictEqual(r2.byNumber[9], "https://sivas.bel.tr/b");
  for (const emptyNum of [2, 3, 4, 5, 6, 7, 8, 10, 17]) {
    assert.strictEqual(r2.byNumber[emptyNum], undefined, `#${emptyNum} kesinlikle boş kalmalıdır`);
  }
  console.log("   ✅ Başarılı!\n");

  // TEST 3: Multiple sources under one number (inline + multiline + repeated same number) AND same URL under multiple numbers
  console.log("3. Aynı numarada birden fazla kaynak ve aynı URL'nin farklı numaralarda korunması:");
  const multiSources = [
    "1https://islamansiklopedisi.org.tr/ibn-ebus-sukr",
    "https://islamdusunceatlasi.org/muhyiddin-el-magribi/220",
    "2-https://a.org/x ve https://b.org/y",
    "5-https://tr.wikipedia.org/wiki/Mirim",
    "5-https://islamdusunceatlasi.org/mirim-celebi/371",
    "8-https://islamansiklopedisi.org.tr/ibn-ebus-sukr"
  ].join("\n");
  const r3 = parser.parseNumberedBulkSources(multiSources, p1Criteria);
  assert.strictEqual(r3.status, "parsed");
  assert.strictEqual(r3.migratedCount, 4);
  assert.strictEqual(r3.byNumber[1], "https://islamansiklopedisi.org.tr/ibn-ebus-sukr\nhttps://islamdusunceatlasi.org/muhyiddin-el-magribi/220");
  assert.strictEqual(r3.byNumber[2], "https://a.org/x ve https://b.org/y");
  assert.strictEqual(r3.byNumber[5], "https://tr.wikipedia.org/wiki/Mirim\nhttps://islamdusunceatlasi.org/mirim-celebi/371");
  assert.strictEqual(r3.byNumber[8], "https://islamansiklopedisi.org.tr/ibn-ebus-sukr");
  console.log("   ✅ Başarılı!\n");

  // TEST 4: Student notes attached to URLs are preserved verbatim
  console.log("4. Öğrenci açıklamalarının ve URL'lerin değiştirilmeden korunması:");
  const withNotes = [
    "1farklı isminin kaynakçası: https://islamansiklopedisi.org.tr/halili-semseddin",
    "5https://islamsci.mcgill.ca/RASI/BEA/Ibn_al-Saffar_BEA.pdf (türkçe çevirili olmsı gerekiyor)",
    "13tambilinmiyor.https://tr.wikipedia.org/wiki/X"
  ].join("\n");
  const r4 = parser.parseNumberedBulkSources(withNotes, p1Criteria);
  assert.strictEqual(r4.status, "parsed");
  assert.strictEqual(r4.byNumber[1], "farklı isminin kaynakçası: https://islamansiklopedisi.org.tr/halili-semseddin");
  assert.strictEqual(r4.byNumber[5], "https://islamsci.mcgill.ca/RASI/BEA/Ibn_al-Saffar_BEA.pdf (türkçe çevirili olmsı gerekiyor)");
  assert.strictEqual(r4.byNumber[13], "tambilinmiyor.https://tr.wikipedia.org/wiki/X");
  console.log("   ✅ Başarılı!\n");

  // TEST 5: Unnumbered sources -> MUST NOT GUESS (Rule #10)
  console.log("5. Numarasız kaynakların yanlış kritere yerleştirilmemesi ve unmatched raporlanması (Kural 10):");
  const unnumbered = [
    "https://www.kulturportali.gov.tr/",
    "https://kureansiklopedi.com/tr",
    "https://www.sivas.bel.tr/"
  ].join("\n");
  const r5 = parser.parseNumberedBulkSources(unnumbered, p1Criteria);
  assert.strictEqual(r5.status, "unmatched");
  assert.strictEqual(r5.reason, "unnumbered_sources");
  assert.strictEqual(r5.migratedCount, 0);
  assert.strictEqual(r5.unmatchedBlocks.length, 1);
  console.log("   ✅ Başarılı!\n");

  // TEST 6: Leading unnumbered header + 1..12 on 13-criterion project -> AMBIGUOUS SHIFTED (Rule #10)
  console.log("6. Başta numarasız kaynak + 1..12 kaymalı numaralandırmanın belirsiz olarak korunması (Kural 10):");
  const p2Criteria = Array.from({ length: 13 }, (_, i) => ({ key: `b${i + 1}`, title: `${i + 1}. Kriter` }));
  const shifted = [
    "farklı isminin kaynakçası: https://islamansiklopedisi.org.tr/kasi",
    "1-https://a.org/1",
    "2-https://a.org/2",
    "12-https://a.org/12"
  ].join("\n");
  const r6 = parser.parseNumberedBulkSources(shifted, p2Criteria);
  assert.strictEqual(r6.status, "unmatched");
  assert.strictEqual(r6.reason, "ambiguous_shifted_numbering_leading_line");
  assert.strictEqual(r6.migratedCount, 0);
  console.log("   ✅ Başarılı!\n");

  // TEST 7: Empty numbered template (only bare 1..13) -> empty_template (0 migrated, 0 unmatched)
  console.log("7. Yalnızca boş numara şablonu (1..13) içeren kayıtların boş şablon olarak tanınması:");
  const emptyTpl = "1\n\n2\n\n3\n\n4\n\n5";
  const r7 = parser.parseNumberedBulkSources(emptyTpl, p2Criteria);
  assert.strictEqual(r7.status, "empty_template");
  assert.strictEqual(r7.migratedCount, 0);
  assert.strictEqual(r7.unmatchedBlocks.length, 0);
  console.log("   ✅ Başarılı!\n");

  // TEST 8: URL extraction safety (handles glued URLs, trailing punctuation, rejects javascript:)
  console.log("8. Tıklanabilir URL çıkarımı ve XSS/javascript: koruması:");
  const urls = parser.extractClickableUrls(
    "https://a.org/p1, https://b.org/p2?x=1&y=2. javascript:alert(1) https://c.org/ahttps://d.org/b"
  );
  assert.deepStrictEqual(urls, [
    "https://a.org/p1",
    "https://b.org/p2?x=1&y=2",
    "https://c.org/a",
    "https://d.org/b"
  ]);
  console.log("   ✅ Başarılı!\n");

  // TEST 9: Key naming safety (no double "__" inside criterionKey so split("__") stays intact!)
  console.log("9. Anahtar biçimi ve idempotans (tekrar çalıştırmada 0 çoğaltma) testi:");
  const srcKey = parser.getCriterionSourceKey("c1_yapi_adi");
  assert.strictEqual(srcKey, "c1_yapi_adi_kaynak");
  assert.strictEqual(srcKey.includes("__"), false, "criterionKey içinde çift alt çizgi olmamalı");
  assert.strictEqual(parser.isPerCriterionSourceKey(srcKey), true);
  assert.strictEqual(parser.isPerCriterionSourceKey("c18_kaynak"), false);

  const seed = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/tubitak-seed-data.json"), "utf8"));
  const synthRecords = {
    "divrigi-ulu-camii__c1_yapi_adi": {
      id: "divrigi-ulu-camii__c1_yapi_adi",
      projectId: "proje-tarih",
      itemId: "divrigi-ulu-camii",
      criterionKey: "c1_yapi_adi",
      content: "Divriği Ulu Camii ve Darüşşifası",
      studentId: "stu-busenur",
      studentName: "Busenur Esila ÖZDEMİR",
      version: 2,
      status: "in_review"
    },
    "divrigi-ulu-camii__c18_kaynak": {
      id: "divrigi-ulu-camii__c18_kaynak",
      projectId: "proje-tarih",
      itemId: "divrigi-ulu-camii",
      criterionKey: "c18_kaynak",
      content: "1-https://www.kulturportali.gov.tr/portal/divrigiulucamiivedarussifasi\n2-\n3-https://www.sivas.gov.tr/divrigi",
      studentId: "stu-busenur",
      studentName: "Busenur Esila ÖZDEMİR",
      version: 1,
      status: "in_review"
    }
  };
  const plan1 = parser.planFullSourceMigration(synthRecords, seed);
  assert.strictEqual(plan1.plannedInserts.length, 2);
  assert.strictEqual(plan1.plannedInserts[0].record_key, "divrigi-ulu-camii__c1_yapi_adi_kaynak");
  assert.strictEqual(plan1.plannedInserts[1].record_key, "divrigi-ulu-camii__c3_medeniyet_kaynak");

  // Simulate applying inserts and re-running migration -> MUST plan 0 inserts (100% idempotent)
  const afterApply = { ...synthRecords };
  for (const row of plan1.plannedInserts) {
    afterApply[row.record_key] = {
      id: row.record_key,
      projectId: row.project_id,
      itemId: row.item_id,
      criterionKey: row.criterion_key,
      content: row.content,
      studentId: row.student_id,
      studentName: row.student_name,
      version: row.version,
      status: row.status
    };
  }
  // Verify original answer & original bulk record untouched
  assert.strictEqual(afterApply["divrigi-ulu-camii__c1_yapi_adi"].content, "Divriği Ulu Camii ve Darüşşifası");
  assert.ok(afterApply["divrigi-ulu-camii__c18_kaynak"].content.includes("divrigiulucamiivedarussifasi"));
  const plan2 = parser.planFullSourceMigration(afterApply, seed);
  assert.strictEqual(plan2.plannedInserts.length, 0, "İkinci çalıştırmada yeni kayıt çoğaltılmamalı (idempotent)");
  assert.strictEqual(plan2.skippedExisting.length, 2);
  console.log("   ✅ Başarılı!\n");

  console.log("🎉 TÜM KAYNAK EŞLEŞTİRME & İDEMPOTANS BİRİM TESTLERİ BAŞARIYLA GEÇTİ (9/9)!");
}

run();
