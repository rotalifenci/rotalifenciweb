/**
 * ============================================================================
 * ROTALI FENCİ — DETERMINISTIC TÜBİTAK PER-CRITERION SOURCE PARSER & MIGRATOR
 * ============================================================================
 * Rules enforced strictly:
 * 1. Source numbered N maps ONLY to criterion #N (1-indexed within project criteria).
 * 2. Empty / explicit no-source markers ("", "-", "?", "yok.", "bilinmiyor") -> "".
 * 3. Never invents, searches, or borrows sources from another criterion.
 * 4. Multiple sources under the same number (same line or multi-line or repeated N) -> all preserved.
 * 5. Same URL under multiple numbers -> preserved under each corresponding criterion.
 * 6. Student URLs and source notes are preserved verbatim (never modified or rewritten).
 * 7. Handles "1-", "1 -", "1.", "1–", "1—", "1)", "1:", "1https://", "1 https://", "7\nhttps://...", etc.
 * 8. Unnumbered, shifted-header, or out-of-range entries are NOT guessed -> returned in `unmatched`.
 */

const EMPTY_SOURCE_MARKERS = new Set([
  "",
  "-",
  "–",
  "—",
  "?",
  "yok",
  "yok.",
  "yoktur",
  "yoktur.",
  "bilinmiyor",
  "bilinmiyor.",
  "bilinmiyor?",
  "bilnmiyor",
  "bilnmiyor?",
  "bulunamadi",
  "bulunamadi.",
  "bulunamadı",
  "bulunamadı.",
  "kaynak yok",
  "kaynak yok."
]);

function isExplicitEmptySource(val) {
  const s = String(val || "").trim();
  if (!s) return true;
  if (/https?:\/\/|www\.|\/\//i.test(s)) return false;
  const norm = s.toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").trim();
  if (EMPTY_SOURCE_MARKERS.has(norm)) return true;
  if (/^[-–—_.?/\s]+$/.test(norm)) return true;
  return false;
}

/**
 * Criterion key -> per-criterion source key (single underscore suffix so record_key has only one "__").
 */
function getCriterionSourceKey(criterionKey) {
  return `${String(criterionKey || "").trim()}_kaynak`;
}

function isPerCriterionSourceKey(criterionKey) {
  const k = String(criterionKey || "").trim();
  return k.endsWith("_kaynak") && k !== "c18_kaynak";
}

/**
 * Match the start of a numbered source line:
 * Examples matched:
 *   "1-https://..."
 *   "2 -https://..."
 *   "9- https://..."
 *   "1. https://..."
 *   "1) https://..."
 *   "1: https://..."
 *   "1– https://..."
 *   "1https://..."
 *   "12hhttps://..."
 *   "2//ismi.mpiwg-berlin..."
 *   "1  https://..."
 *   "1farklı isminin kaynakçası:https://..."
 *   "2yok."
 *   "8?"
 *   "4bilnmiyor?"
 *   "13tambilinmiyor.https://..."
 *   "13" (bare criterion number on its own line)
 *   "6-" (criterion number + dash only)
 */
const NUMBERED_LINE_RE = /^(\d{1,2})(?:$|\s*[-–—.):]\s*(.*)$|\s+(.*)$|(?=(?:https?:|hhttps?:|ttps?:|\/\/|www\.|yok\b|bilinmiyor|bilnmiyor|tambilinmiyor|farklı|farkli|asıl|asil|\?))(.*)$)/i;

function matchNumberedLine(trimmedLine, maxCriterionNumber) {
  const m = trimmedLine.match(NUMBERED_LINE_RE);
  if (!m) return null;
  const num = parseInt(m[1], 10);
  if (!Number.isFinite(num) || num < 1) return null;
  // Guard against years like "1923 ..." or numbers > 99 (already 1-2 digits) or e.g. "20. yüzyıl"
  // Keep numbers up to 99 so out-of-range detection (> maxCriterionNumber) catches invalid numbers explicitly.
  const rest = (m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : (m[4] !== undefined ? m[4] : ""))).trim();
  // Avoid false positive on plain prose like "15 yüzyılda" or "12 adet" if there's no separator/url/marker and num > maxCriterionNumber
  if (num > maxCriterionNumber && !/^[-–—.):]/.test(trimmedLine.slice(m[1].length).trim()) && !/https?:|\/\//i.test(rest)) {
    return null;
  }
  return { num, rest };
}

/**
 * Parse a bulk numbered KAYNAK/KAYNAKÇA string strictly into per-criterion sources.
 *
 * @param {string} rawText - Original student bulk KAYNAK text
 * @param {Array<{key: string, title: string}>} contentCriteria - Ordered content criteria (excluding bulk KAYNAK itself), 1-indexed
 * @returns {{
 *   status: "parsed" | "empty_template" | "unmatched",
 *   reason: string | null,
 *   byNumber: Object<number, string>,
 *   byCriterionKey: Object<string, string>,
 *   migratedCount: number,
 *   emptyCriteriaCount: number,
 *   unmatchedBlocks: Array<{reason: string, text: string}>,
 *   rawText: string
 * }}
 */
function parseNumberedBulkSources(rawText, contentCriteria) {
  const original = String(rawText ?? "");
  const normalized = original.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");
  const maxNum = Array.isArray(contentCriteria) ? contentCriteria.length : 0;

  const nonEmptyLines = lines.map((l, idx) => ({ raw: l, trimmed: l.trim(), idx })).filter(x => x.trimmed.length > 0);
  if (nonEmptyLines.length === 0 || maxNum === 0) {
    return {
      status: "empty_template",
      reason: "empty_input",
      byNumber: {},
      byCriterionKey: {},
      migratedCount: 0,
      emptyCriteriaCount: maxNum,
      unmatchedBlocks: [],
      rawText: original
    };
  }

  // First pass: locate all numbered line headers and any leading unnumbered lines before the first number
  const leadingLines = [];
  const entries = []; // { num, chunks: string[] }
  let current = null;

  for (const lineObj of nonEmptyLines) {
    const matched = matchNumberedLine(lineObj.trimmed, maxNum);
    if (matched) {
      current = { num: matched.num, chunks: [] };
      if (matched.rest.length > 0) {
        current.chunks.push(matched.rest);
      }
      entries.push(current);
    } else if (current) {
      // Continuation line belonging to the active numbered entry (e.g. multi-line URLs under number 1 or URL on next line after bare "7")
      current.chunks.push(lineObj.trimmed);
    } else {
      leadingLines.push(lineObj.trimmed);
    }
  }

  // Case 1: Zero numbered headers found -> completely unnumbered bulk record (Rule #10: DO NOT GUESS)
  if (entries.length === 0) {
    return {
      status: "unmatched",
      reason: "unnumbered_sources",
      byNumber: {},
      byCriterionKey: {},
      migratedCount: 0,
      emptyCriteriaCount: maxNum,
      unmatchedBlocks: [{ reason: "unnumbered_sources", text: original.trim() }],
      rawText: original
    };
  }

  // Case 2: Leading unnumbered source text/URL BEFORE numbered list (e.g. "asıl ismi: https://..." followed by 1..12 on a 13-criterion project)
  // Rule #10: Ambiguous numbering offset! Do NOT shift or misplace; preserve original intact & report for admin review.
  if (leadingLines.length > 0) {
    const nums = entries.map(e => e.num);
    const maxFound = Math.max(...nums);
    const minFound = Math.min(...nums);
    const isShiftedOffset = minFound === 1 && maxFound === maxNum - 1;
    const reason = isShiftedOffset ? "ambiguous_shifted_numbering_leading_line" : "leading_unnumbered_content";
    return {
      status: "unmatched",
      reason,
      byNumber: {},
      byCriterionKey: {},
      migratedCount: 0,
      emptyCriteriaCount: maxNum,
      unmatchedBlocks: [{ reason, text: original.trim() }],
      rawText: original
    };
  }

  // Case 3: Merge entries by criterion number (handling repeated numbers like two "6-" lines)
  const rawByNum = new Map();
  const outOfRangeBlocks = [];

  for (const entry of entries) {
    const combined = entry.chunks.join("\n").trim();
    if (entry.num < 1 || entry.num > maxNum) {
      if (!isExplicitEmptySource(combined)) {
        outOfRangeBlocks.push({
          reason: `out_of_range_criterion_${entry.num}`,
          text: `${entry.num}: ${combined}`
        });
      }
      continue;
    }
    if (isExplicitEmptySource(combined)) {
      continue;
    }
    if (!rawByNum.has(entry.num)) {
      rawByNum.set(entry.num, []);
    }
    // Preserve every non-empty chunk under this criterion number in original order
    const existingList = rawByNum.get(entry.num);
    for (const chunk of entry.chunks) {
      if (!isExplicitEmptySource(chunk)) {
        existingList.push(chunk);
      }
    }
  }

  const byNumber = {};
  const byCriterionKey = {};
  let migratedCount = 0;

  for (let i = 0; i < contentCriteria.length; i++) {
    const num = i + 1;
    const crit = contentCriteria[i];
    const chunks = rawByNum.get(num) || [];
    const finalText = chunks.join("\n").trim();
    if (finalText.length > 0 && !isExplicitEmptySource(finalText)) {
      byNumber[num] = finalText;
      byCriterionKey[crit.key] = finalText;
      migratedCount++;
    }
  }

  const emptyCriteriaCount = maxNum - migratedCount;
  const status = migratedCount === 0 && outOfRangeBlocks.length === 0 ? "empty_template" : "parsed";

  return {
    status,
    reason: outOfRangeBlocks.length > 0 ? "partial_out_of_range" : (status === "empty_template" ? "empty_numbered_template" : null),
    byNumber,
    byCriterionKey,
    migratedCount,
    emptyCriteriaCount,
    unmatchedBlocks: outOfRangeBlocks,
    rawText: original
  };
}

/**
 * Safely extract clickable HTTP(S) URLs from a criterion source string.
 * Rejects javascript:, data:, vbscript:, etc.
 * Handles adjacent typos like "https://a.comve https://b.com" or trailing punctuation.
 */
function extractClickableUrls(text) {
  const s = String(text || "");
  if (!s.trim()) return [];
  const matches = s.match(/https?:\/\/[^\s<>"'()]+/gi) || [];
  const urls = [];
  const seen = new Set();
  for (let raw of matches) {
    // Strip trailing sentence punctuation that is not part of a URL
    let cleaned = raw.replace(/[.,;:!?]+$/, "");
    // Handle student typo where two URLs were glued together without a space ("...mhttps://...")
    const gluedIdx = cleaned.indexOf("http", 8);
    const parts = gluedIdx > 0 ? [cleaned.slice(0, gluedIdx), cleaned.slice(gluedIdx)] : [cleaned];
    for (let u of parts) {
      u = u.replace(/[.,;:!?]+$/, "").trim();
      if (!/^https?:\/\/[^\s]+$/i.test(u)) continue;
      if (!seen.has(u)) {
        seen.add(u);
        urls.push(u);
      }
    }
  }
  return urls;
}

/**
 * Get the ordered list of content criteria for a project (excluding the legacy bulk KAYNAK/KAYNAKÇA criterion).
 */
function getContentCriteriaForProject(projectId, criteriaList) {
  const list = Array.isArray(criteriaList) ? criteriaList : [];
  if (projectId === "proje-tarih") {
    return list.filter(c => c && c.key !== "c18_kaynak");
  }
  if (projectId === "proje-bilim") {
    return list.filter(c => c && c.key !== "c13_kaynakca");
  }
  return list;
}

/**
 * Get the legacy bulk source criterion key for a project, if any.
 */
function getLegacyBulkSourceKey(projectId) {
  if (projectId === "proje-tarih") return "c18_kaynak";
  if (projectId === "proje-bilim") return "c13_kaynakca";
  return null;
}

/**
 * Plan the full non-destructive, idempotent source migration from an exported records map + seedData.
 * NEVER modifies existing content answers or deletes legacy bulk records.
 */
function planFullSourceMigration(recordsMap, seedData) {
  const summary = {
    projectsInspected: 0,
    totalOriginalRecords: Object.keys(recordsMap || {}).length,
    bulkRecordsInspected: 0,
    project3EventSourcesVerified: 0,
    perProject: {},
    plannedInserts: [],     // { record_key, project_id, item_id, criterion_key, content, student_id, student_name, source_origin }
    skippedExisting: [],    // already present in recordsMap (idempotency!)
    unmatchedItems: [],     // Rule #10 admin review items
    emptyTemplateItems: []
  };

  const projects = seedData?.projects || {};
  for (const [projId, proj] of Object.entries(projects)) {
    summary.projectsInspected++;
    const items = proj.items || [];
    const contentCriteria = getContentCriteriaForProject(projId, proj.criteriaList || []);
    const bulkKey = getLegacyBulkSourceKey(projId);

    const pStat = {
      projectId: projId,
      title: proj.title || projId,
      itemCount: items.length,
      contentCriteriaCount: contentCriteria.length,
      totalPossibleCriterionSources: projId === "proje-siyer" ? items.length * 3 : items.length * contentCriteria.length,
      bulkRecordsFound: 0,
      parsedItemsCount: 0,
      emptyTemplateItemsCount: 0,
      unmatchedItemsCount: 0,
      migratedSourcesCount: 0,
      alreadyPresentCount: 0,
      emptyCriteriaCount: 0
    };

    if (projId === "proje-siyer") {
      // Proje 3 already stores per-event sources in c3_kaynakca / c3_kaynakca_2 / c3_kaynakca_3
      const eventKeys = ["c3_kaynakca", "c3_kaynakca_2", "c3_kaynakca_3"];
      let filled = 0;
      let empty = 0;
      for (const it of items) {
        for (const ek of eventKeys) {
          const rec = recordsMap[`${it.id}__${ek}`];
          if (rec && typeof rec.content === "string" && rec.content.trim().length > 0) {
            filled++;
          } else {
            empty++;
          }
        }
      }
      pStat.migratedSourcesCount = 0; // already per-event, no migration needed
      pStat.alreadyPresentCount = filled;
      pStat.emptyCriteriaCount = empty;
      summary.project3EventSourcesVerified = filled;
      summary.perProject[projId] = pStat;
      continue;
    }

    if (!bulkKey) {
      summary.perProject[projId] = pStat;
      continue;
    }

    for (const it of items) {
      const bulkRec = recordsMap[`${it.id}__${bulkKey}`];
      const rawContent = bulkRec && typeof bulkRec.content === "string" ? bulkRec.content : "";
      if (!rawContent.trim()) {
        pStat.emptyCriteriaCount += contentCriteria.length;
        continue;
      }

      pStat.bulkRecordsFound++;
      summary.bulkRecordsInspected++;

      const parsed = parseNumberedBulkSources(rawContent, contentCriteria);
      if (parsed.status === "unmatched") {
        pStat.unmatchedItemsCount++;
        pStat.emptyCriteriaCount += contentCriteria.length;
        summary.unmatchedItems.push({
          projectId: projId,
          projectTitle: proj.title || projId,
          itemId: it.id,
          itemTitle: it.title || it.id,
          studentId: bulkRec.studentId || it.assignedStudentId || "",
          studentName: bulkRec.studentName || it.assignedStudentName || "",
          legacyCriterionKey: bulkKey,
          reason: parsed.reason,
          originalContent: rawContent
        });
        continue;
      }

      if (parsed.status === "empty_template") {
        pStat.emptyTemplateItemsCount++;
        pStat.emptyCriteriaCount += contentCriteria.length;
        summary.emptyTemplateItems.push({
          projectId: projId,
          itemId: it.id,
          itemTitle: it.title || it.id,
          studentName: bulkRec.studentName || ""
        });
        continue;
      }

      pStat.parsedItemsCount++;
      pStat.emptyCriteriaCount += parsed.emptyCriteriaCount;

      if (parsed.unmatchedBlocks.length > 0) {
        summary.unmatchedItems.push({
          projectId: projId,
          projectTitle: proj.title || projId,
          itemId: it.id,
          itemTitle: it.title || it.id,
          studentId: bulkRec.studentId || it.assignedStudentId || "",
          studentName: bulkRec.studentName || it.assignedStudentName || "",
          legacyCriterionKey: bulkKey,
          reason: parsed.reason,
          originalContent: parsed.unmatchedBlocks.map(b => b.text).join("\n")
        });
      }

      for (const crit of contentCriteria) {
        const srcText = parsed.byCriterionKey[crit.key];
        if (!srcText || !srcText.trim()) continue;
        const srcCritKey = getCriterionSourceKey(crit.key);
        const recKey = `${it.id}__${srcCritKey}`;
        const existingRec = recordsMap[recKey];
        if (existingRec && typeof existingRec.content === "string" && existingRec.content.trim().length > 0) {
          pStat.alreadyPresentCount++;
          summary.skippedExisting.push(recKey);
          continue;
        }
        pStat.migratedSourcesCount++;
        summary.plannedInserts.push({
          record_key: recKey,
          project_id: projId,
          item_id: it.id,
          criterion_key: srcCritKey,
          content: srcText,
          student_id: bulkRec.studentId || it.assignedStudentId || "",
          student_name: bulkRec.studentName || it.assignedStudentName || "",
          version: 1,
          status: bulkRec.status || "draft",
          explicit_delete: false,
          updated_at: bulkRec.updatedAt || new Date().toISOString(),
          source_origin: `migrated_from_${bulkKey}`
        });
      }
    }

    summary.perProject[projId] = pStat;
  }

  return summary;
}

module.exports = {
  isExplicitEmptySource,
  getCriterionSourceKey,
  isPerCriterionSourceKey,
  matchNumberedLine,
  parseNumberedBulkSources,
  extractClickableUrls,
  getContentCriteriaForProject,
  getLegacyBulkSourceKey,
  planFullSourceMigration
};
