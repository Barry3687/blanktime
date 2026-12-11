"use strict";
const fs = require("node:fs");
const svgSafety = require("./svg-safety.js");
const { validateQuestionDiagram } = require("./diagram-validation.js");
function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}
function nonempty(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function validatePackage(data) {
  requireCondition(data?.format === "blanktime.study-package/v1", "教材包版本錯誤");
  requireCondition(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.courseId ?? ""), "courseId 格式錯誤");
  requireCondition(nonempty(data.title), "缺少課程標題");
  requireCondition(data.revision === undefined || Number.isInteger(data.revision) && data.revision > 0, "revision 若填寫必須是正整數");
  requireCondition(Array.isArray(data.warnings) && data.warnings.every(nonempty), "warnings 格式錯誤");
  requireCondition(Array.isArray(data.lessons) && data.lessons.length > 0, "缺少章節");
  const chapters = new Set();
  const concepts = new Map();
  for (const lesson of data.lessons) {
    requireCondition(/^ch\d{2}-[a-z0-9-]+$/.test(lesson.id ?? "") && !chapters.has(lesson.id), "章節 ID 錯誤或重複");
    chapters.add(lesson.id);
    requireCondition(nonempty(lesson.title), "章節缺少標題");
    requireCondition(Array.isArray(lesson.sources) && lesson.sources.length > 0, "缺少來源");
    const sourceIds = new Set();
    for (const source of lesson.sources) {
      requireCondition(nonempty(source.id) && !sourceIds.has(source.id) && nonempty(source.title)
        && (source.pages === undefined || nonempty(source.pages)) && (source.pdfPages === undefined || nonempty(source.pdfPages)), "來源欄位缺漏或重複");
      sourceIds.add(source.id);
    }
    requireCondition(Array.isArray(lesson.concepts) && lesson.concepts.length > 0, "缺少觀念");
    for (const concept of lesson.concepts) {
      requireCondition(new RegExp("^" + lesson.id.slice(0, 4) + "-c\\d{2}$").test(concept.id ?? "")
        && !concepts.has(concept.id), "觀念 ID 錯誤或重複");
      concepts.set(concept.id, { chapterId: lesson.id, order: concepts.size });
      requireCondition(nonempty(concept.title) && nonempty(concept.goal), "觀念缺少標題或目標");
      requireCondition(Array.isArray(concept.prerequisites) && concept.prerequisites.every(nonempty), "先備知識格式錯誤");
      requireCondition(Array.isArray(concept.sources) && concept.sources.length > 0
        && concept.sources.every(id => sourceIds.has(id)), "來源參照不存在");
      requireCondition(Array.isArray(concept.sections) && concept.sections.length > 0, "缺少教學段落");
      for (const section of concept.sections) {
        requireCondition(nonempty(section.title) && (section.origin === undefined || nonempty(section.origin)) && (section.collapsible === undefined || typeof section.collapsible === "boolean")
          && Array.isArray(section.blocks) && section.blocks.length > 0, "教學段落缺漏");
        for (const block of section.blocks) {
          requireCondition(block.collapsible === undefined || typeof block.collapsible === "boolean", "區塊收合設定錯誤");
          requireCondition(["text", "formula", "image", "diagram", "table", "list", "box"].includes(block.type), "不支援的內容區塊");
          if (["text", "formula"].includes(block.type)) requireCondition(nonempty(block.text), "缺少文字或公式");
          if (block.type === "table") requireCondition(Array.isArray(block.headers) && block.headers.length > 0 && block.headers.every(nonempty) && (block.caption === undefined || typeof block.caption === "string") && Array.isArray(block.rows) && block.rows.length > 0 && block.rows.every(row => Array.isArray(row) && row.length === block.headers.length && row.every(cell => typeof cell === "string")), "表格欄數或文字錯誤");
          if (block.type === "list") requireCondition((block.ordered === undefined || typeof block.ordered === "boolean") && Array.isArray(block.items) && block.items.length > 0 && block.items.every(nonempty), "條列格式錯誤");
          if (block.type === "box") requireCondition((['key','shortcut','note'].includes(block.variant) || block.variant === undefined && Array.isArray(block.lines)) && ['title','text','formula'].every(k => block[k] === undefined || typeof block[k] === 'string') && ['items','lines'].every(k => block[k] === undefined || Array.isArray(block[k]) && block[k].every(nonempty)) && (nonempty(block.text) || nonempty(block.formula) || block.items?.length > 0 || block.lines?.length > 0), "重點框格式錯誤");
          if (block.type === "image") requireCondition(
            /^assets\/images\/[a-zA-Z0-9_./-]+\.(svg|png|jpg|jpeg|webp)$/.test(block.src ?? "")
            && !block.src.includes("..") && nonempty(block.alt), "圖片路徑或說明錯誤");
          if (block.type === "diagram") requireCondition(nonempty(block.kind), "缺少圖表類型，需再由目的地驗證");
          if (block.type === "diagram" && block.kind === "svg") { requireCondition(svgSafety, "SVG 安全驗證器尚未載入"); svgSafety.validateBlock(block); }
        }
      }
      for (const key of ["sourceSummary", "takeaway", "nextPreview"]) requireCondition(concept[key] === undefined || typeof concept[key] === "string", "觀念選填文字格式錯誤");
      if (concept.practice !== undefined) { const p = concept.practice; requireCondition(p && nonempty(p.prompt) && (nonempty(p.referenceSteps) || Array.isArray(p.referenceSteps) && p.referenceSteps.length > 0 && p.referenceSteps.every(nonempty)) && (p.examShortcut === undefined || typeof p.examShortcut === "string"), "進階短題格式錯誤"); }
      const quiz = concept.quiz;
      for (const key of ["solution", "examShortcut", "derivationPrompt"]) requireCondition(quiz?.[key] === undefined || typeof quiz[key] === "string", "測驗選填文字格式錯誤");
      requireCondition(quiz && nonempty(quiz.prompt) && Array.isArray(quiz.options)
        && quiz.options.length === 4 && quiz.options.every(nonempty)
        && new Set(quiz.options.map(value => value.trim())).size === 4, "題目必須有四個不重複選項");
      requireCondition(Number.isInteger(quiz.answer) && quiz.answer >= 0 && quiz.answer <= 3, "答案索引必須為 0 至 3");
      requireCondition(nonempty(quiz.hint) && Array.isArray(quiz.explanations)
        && quiz.explanations.length === 4 && quiz.explanations.every(nonempty), "缺少提示或選項解析");
      validateQuestionDiagram(quiz.diagram);
      validateQuestionDiagram(concept.practice?.diagram);
    }
  }
  requireCondition(Array.isArray(data.study) && data.study.length === chapters.size, "讀書規劃需涵蓋所有章節");
  const planned = new Set();
  const linked = new Set();
  for (const chapter of data.study) {
    requireCondition(chapters.has(chapter.chapterId) && !planned.has(chapter.chapterId), "讀書規劃章節錯誤或重複");
    planned.add(chapter.chapterId);
    requireCondition(chapter.mastery === null || ["A+", "A", "B", "C", "F"].includes(chapter.mastery), "熟悉度必須是 A+/A/B/C/F 或 null");
    requireCondition(Array.isArray(chapter.tasks), "缺少讀書任務");
    for (const task of chapter.tasks) {
      const concept = concepts.get(task.conceptId);
      requireCondition(concept?.chapterId === chapter.chapterId && !linked.has(task.conceptId), "任務觀念錯誤或重複");
      linked.add(task.conceptId);
      requireCondition([30, 60].includes(task.minutes), "任務長度必須為 30 或 60 分鐘");
      requireCondition(Array.isArray(task.prerequisiteIds)
        && new Set(task.prerequisiteIds).size === task.prerequisiteIds.length
        && task.prerequisiteIds.every(id => concepts.has(id) && concepts.get(id).order < concept.order), "先備 ID 不存在、重複或順序錯誤");
    }
  }
  requireCondition(linked.size === concepts.size, "部分觀念未連結讀書任務");
  return { chapters: chapters.size, concepts: concepts.size };
}

// ---- Quality audit: catches obvious shortcuts only; validatePackage above stays unchanged ----
// Basic lessons are not forced to carry practice or every box; only clear signs of low effort are issues.
// Length alone never blocks: a short beginner lesson is fine, so section count, char count and late-chapter shrink are reminders.
const TRACKS = ["stem", "language", "skill", "general"];
const MIN_SECTIONS = 3, MIN_CHARS = 240, SHRINK_RATIO = 0.6;
// Short correct language/skill feedback such as「時態錯誤，應用過去式」is fine; stem explanations need the wrong step.
const MIN_EXPLANATION = { stem: 12, language: 8, skill: 8, general: 10 };
const LEAK = /答案(?:是|為|就是)|正解(?:是|為)|選\s*[(（]?[A-DＡ-Ｄ][)）]?(?![A-Za-z])/;
function strings(value) {
  if (typeof value === "string") return [value];
  return Array.isArray(value) ? value.flatMap(strings) : [];
}
// Visible teaching text of one block; SVG markup, alt text and image paths do not count.
function blockText(block) {
  return strings([block.text, block.formula, block.title, block.caption, block.headers, block.rows, block.items, block.lines]).join("");
}
function blocksOf(concept) {
  return (concept.sections || []).flatMap(section => section.blocks || []);
}
function conceptChars(concept) {
  return blocksOf(concept).reduce((sum, block) => sum + blockText(block).length, 0);
}
function squash(text) {
  return typeof text === "string" ? text.replace(/\s+/g, "") : "";
}
// Calculation-heavy material: any formula block, or inline LaTeX in at least half the concepts.
function detectTrack(data) {
  const concepts = (data.lessons || []).flatMap(lesson => lesson.concepts || []);
  if (concepts.some(c => blocksOf(c).some(block => block.type === "formula"))) return "stem";
  const withMath = concepts.filter(c => blocksOf(c).some(block => /\$[^$]+\$|\\\(|\\\[/.test(blockText(block)))).length;
  return concepts.length && withMath / concepts.length >= 0.5 ? "stem" : "general";
}
function auditPackage(data, options = {}) {
  const requested = options.track || "auto";
  if (requested !== "auto" && !TRACKS.includes(requested)) throw new Error("track 必須是 auto、" + TRACKS.join("、"));
  const track = requested === "auto" ? detectTrack(data) : requested, minExplanation = MIN_EXPLANATION[track];
  const issues = [], warnings = [], lengths = [];
  for (const lesson of data.lessons || []) {
    const concepts = lesson.concepts || [], chars = concepts.map(conceptChars);
    concepts.forEach((concept, index) => {
      const at = concept.id + "：", quiz = concept.quiz || {}, sections = (concept.sections || []).length;
      lengths.push(chars[index]);
      if (sections < MIN_SECTIONS || chars[index] < MIN_CHARS)
        warnings.push(at + "篇幅偏短（" + sections + " 段、" + chars[index] + " 字；參考 " + MIN_SECTIONS + " 段、" + MIN_CHARS + " 字），確認沒有省略必要步驟即可，不必為字數加內容");
      (quiz.explanations || []).forEach((text, i) => {
        if (squash(text).length < minExplanation)
          issues.push(at + "選項 " + "ABCD"[i] + " 解析過短（少於 " + minExplanation + " 字），請說明為何對或錯在哪");
      });
      const hint = squash(quiz.hint), correct = squash(quiz.options?.[quiz.answer]);
      if (hint && ((correct.length >= 4 && hint.includes(correct)) || LEAK.test(quiz.hint)))
        issues.push(at + "quiz.hint 洩漏正解");
      const solution = squash(quiz.solution), shortcut = squash(quiz.examShortcut);
      if (solution && shortcut && solution === shortcut) issues.push(at + "quiz.solution 與 examShortcut 完全相同，詳解不可複製速解");
      if (!solution) warnings.push(at + "沒有 quiz.solution");
      if (!shortcut) warnings.push(at + "沒有 quiz.examShortcut");
    });
    if (concepts.length >= 6) {
      const avg = list => list.reduce((a, b) => a + b, 0) / list.length, head = avg(chars.slice(0, 3)), tail = avg(chars.slice(-3));
      // Later lessons may simply be lighter concepts, so shrink is a reminder for every track.
      if (tail < head * SHRINK_RATIO)
        warnings.push(lesson.id + "：後 3 課平均 " + Math.round(tail) + " 字，低於前 3 課 " + Math.round(head) + " 字的 60%，確認後半段沒有省略必要推導");
    }
  }
  const total = lengths.reduce((a, b) => a + b, 0);
  const metrics = { track, chapters: (data.lessons || []).length, concepts: lengths.length,
    avgChars: lengths.length ? Math.round(total / lengths.length) : 0, minChars: lengths.length ? Math.min(...lengths) : 0 };
  return { issues, warnings, metrics };
}

function runCli(argv) {
  const flags = argv.filter(arg => arg.startsWith("--")), files = argv.filter(arg => !arg.startsWith("--"));
  requireCondition(files.length === 1 && flags.every(flag => /^--(audit|strict|track=[a-z]+)$/.test(flag)),
    "用法：node validate-package.cjs [--audit|--strict] [--track=stem|language|skill|general] 教材包.json");
  const data = JSON.parse(fs.readFileSync(files[0], "utf8").replace(/^﻿/, ""));
  const result = validatePackage(data);
  console.log("格式通過：" + result.chapters + " 章，" + result.concepts + " 個觀念。來源正確性、圖表及網站同步仍須實際驗證。");
  const strict = flags.includes("--strict");
  if (!strict && !flags.includes("--audit")) return;
  const track = flags.find(flag => flag.startsWith("--track="))?.slice(8) || "auto";
  const { issues, warnings, metrics } = auditPackage(data, { track });
  console.log("品質健檢（" + metrics.track + "）：" + metrics.concepts + " 課，平均 " + metrics.avgChars + " 字、最少 " + metrics.minChars + " 字；"
    + issues.length + " 項須修正、" + warnings.length + " 項提醒。");
  for (const issue of issues) console.log("  ✗ " + issue);
  for (const warning of warnings) console.log("  ! " + warning);
  if (strict && issues.length) process.exitCode = 1;
}

if (require.main === module) {
  try {
    runCli(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { validatePackage, auditPackage };
