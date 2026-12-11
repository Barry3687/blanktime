// Light quality audit for blanktime-study-coach: auditPackage catches obvious shortcuts without turning basic lessons into exams.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawnSync } = require('node:child_process');
const CLI = path.join(__dirname, '../skills/blanktime-study-coach/scripts/validate-package.cjs');
const { validatePackage, auditPackage } = require(CLI);
const example = name => path.join(__dirname, '../skills/blanktime-study-coach/examples', name);
const read = name => JSON.parse(fs.readFileSync(example(name), 'utf8'));

// Existing examples keep passing format validation unchanged.
assert.deepEqual(validatePackage(read('minimal-package.json')), { chapters: 1, concepts: 1 });
assert.deepEqual(validatePackage(read('chalkboard-package.json')), { chapters: 1, concepts: 1 });
assert.deepEqual(validatePackage(read('teaching-style-package.json')), { chapters: 2, concepts: 3 });

// A normal five-step basic lesson: no practice, no examShortcut, gentle and complete.
const para = topic => '以' + topic + '為例：先用生活比喻想像電荷像人群分布，判斷形狀有沒有對稱，再挑一個好算的封閉面，把穿出去的電場總量寫成場強乘面積，最後代入數字與單位，逐步確認方向與量綱，每一步都講清楚理由。';
function concept(i, scale = 1) {
  const id = 'ch01-c' + String(i).padStart(2, '0'), body = para('第' + i + '課').repeat(scale);
  return { id, title: '觀念' + i, goal: '理解高斯定律在說什麼', prerequisites: [], sources: ['plan'],
    sections: [
      { title: '直覺理解', blocks: [{ type: 'text', text: body }] },
      { title: '核心原理與比較', blocks: [{ type: 'table', headers: ['情境', '高斯面'], rows: [['無限長線電荷', '同軸圓柱'], ['均勻球體', '同心球面']] }] },
      { title: '公式與適用條件', blocks: [{ type: 'formula', text: '\\oint \\vec E\\cdot d\\vec A = Q_{enc}/\\varepsilon_0' }, { type: 'box', variant: 'key', text: '只有高度對稱時才能把 E 提出積分號。' }] },
      { title: '帶數字例題', blocks: [{ type: 'text', text: body }] }
    ],
    quiz: { prompt: '半徑 2 m 處的場強為何？', options: ['9.0 N/C', '4.5 N/C', '18 N/C', '2.25 N/C'], answer: 1, hint: '先決定高斯面形狀，再寫出被包圍電荷。',
      explanations: ['忘了除以 2，把直徑當成半徑代入了。', '正確：代入 E=λ/(2πε₀r) 並換算單位。', '把 r 寫成 1 m，代錯距離導致放大兩倍。', '多除了一次 r，誤用點電荷的平方反比。'],
      solution: '取半徑 r、長 L 的同軸圓柱為高斯面，側面通量為 E·2πrL，被包圍電荷為 λL，相除得 E=λ/(2πε₀r)，代入 r=2 m 得 4.5 N/C。' } };
}
function pkg(n = 6, scale = 1) {
  const concepts = Array.from({ length: n }, (_, i) => concept(i + 1, scale));
  return { format: 'blanktime.study-package/v1', courseId: 'audit-test', title: '電磁學', warnings: [],
    lessons: [{ id: 'ch01-gauss-law', title: '第1章、高斯定律', sources: [{ id: 'plan', title: '自學課綱規劃（無外部 PDF）' }], concepts }],
    study: [{ chapterId: 'ch01-gauss-law', mastery: null, tasks: concepts.map(c => ({ conceptId: c.id, minutes: 30, prerequisiteIds: [] })) }] };
}
const issuesOf = data => auditPackage(data).issues.join('\n'), warningsOf = data => auditPackage(data).warnings.join('\n');

// Basic lessons without practice pass with zero issues; a missing examShortcut is only a reminder.
const good = pkg();
validatePackage(good);
const clean = auditPackage(good);
assert.deepEqual(clean.issues, [], clean.issues.join('\n'));
assert.ok(good.lessons[0].concepts.every(c => !c.practice));
assert.match(clean.warnings.join('\n'), /ch01-c01：沒有 quiz\.examShortcut/);
assert.equal(clean.metrics.concepts, 6);

// Length alone never blocks: few sections or few characters are reminders only.
{ const p = pkg(); p.lessons[0].concepts[0].sections.splice(1, 2); assert.deepEqual(auditPackage(p).issues, []); assert.match(warningsOf(p), /ch01-c01：篇幅偏短（2 段/); }
{ const p = pkg(); for (const s of p.lessons[0].concepts[1].sections) for (const b of s.blocks) if (b.type === 'text') b.text = '短'; assert.deepEqual(auditPackage(p).issues, []); assert.match(warningsOf(p), /ch01-c02：篇幅偏短/); }

// Obvious shortcuts are issues.
{ const p = pkg(); p.lessons[0].concepts[0].quiz.explanations[2] = '錯誤。'; assert.match(issuesOf(p), /選項 C 解析過短/); }
{ const p = pkg(); p.lessons[0].concepts[0].quiz.hint = '答案是 4.5 N/C。'; assert.match(issuesOf(p), /hint 洩漏正解/); }
{ const p = pkg(); p.lessons[0].concepts[0].quiz.hint = '可以考慮 4.5 N/C 這個量級'; assert.match(issuesOf(p), /hint 洩漏正解/); }
{ const p = pkg(); p.lessons[0].concepts[0].quiz.hint = '選 B 就對了'; assert.match(issuesOf(p), /hint 洩漏正解/); }
{ const p = pkg(), q = p.lessons[0].concepts[0].quiz; q.examShortcut = q.solution.replace(/，/g, '， '); assert.match(issuesOf(p), /完全相同/);
  q.examShortcut = 'E=λ/(2πε₀r) → 4.5 N/C'; assert.doesNotMatch(issuesOf(p), /完全相同/); }
// Late-chapter shrink is a reminder for every track, including stem; chapters under 6 lessons are not compared.
{ const p = pkg(); p.lessons[0].concepts.slice(0, 3).forEach((c, i) => { p.lessons[0].concepts[i] = concept(i + 1, 3); });
  assert.doesNotMatch(issuesOf(p), /後 3 課/); assert.match(warningsOf(p), /ch01-gauss-law：後 3 課平均 \d+ 字，低於前 3 課/); }
{ const p = pkg(5); p.lessons[0].concepts.slice(0, 3).forEach((c, i) => { p.lessons[0].concepts[i] = concept(i + 1, 3); }); assert.doesNotMatch(warningsOf(p), /後 3 課/); }

// The teaching-style and chalkboard examples are models AI copies, so they must stay clean; minimal-package is legacy-format only.
{ const r = auditPackage(read('chalkboard-package.json')); assert.deepEqual(r.issues, [], r.issues.join('\n')); assert.equal(r.metrics.track, 'stem'); }
{ const r = auditPackage(read('teaching-style-package.json')); assert.deepEqual(r.issues, [], r.issues.join('\n')); assert.deepEqual(r.warnings, [], r.warnings.join('\n')); assert.equal(r.metrics.track, 'stem'); }

// Track-aware thresholds: short but correct language feedback passes; stem still needs the wrong step explained.
{ const p = pkg(); p.lessons[0].concepts[0].quiz.explanations[2] = '時態錯誤，應用過去式';
  assert.match(issuesOf(p), /選項 C 解析過短（少於 12 字）/);
  assert.doesNotMatch(auditPackage(p, { track: 'language' }).issues.join('\n'), /解析過短/);
  p.lessons[0].concepts[0].quiz.explanations[2] = '錯'; assert.match(auditPackage(p, { track: 'skill' }).issues.join('\n'), /少於 8 字/); }
// Outside stem a short closing summary lesson is also a reminder, not a failure.
{ const p = pkg(); p.lessons[0].concepts.slice(0, 3).forEach((c, i) => { p.lessons[0].concepts[i] = concept(i + 1, 3); });
  const r = auditPackage(p, { track: 'general' }); assert.doesNotMatch(r.issues.join('\n'), /後 3 課/); assert.match(r.warnings.join('\n'), /後半段沒有省略必要推導/); }
// Auto detection: formula blocks or LaTeX in most lessons mean stem; plain prose means general.
{ const prose = pkg(); prose.lessons[0].concepts.forEach(c => { c.sections[2].blocks = c.sections[2].blocks.filter(b => b.type !== 'formula'); }); assert.equal(auditPackage(prose).metrics.track, 'general');
  prose.lessons[0].concepts.forEach(c => c.sections[0].blocks.push({ type: 'text', text: '用 \\(E\\) 表示場強' })); assert.equal(auditPackage(prose).metrics.track, 'stem'); }
assert.throws(() => auditPackage(good, { track: 'music' }), /track/);

// Boxes are optional (no reminder at all); a missing solution stays a reminder and never blocks --strict.
{ const p = pkg(); const c = p.lessons[0].concepts[0]; c.sections[2].blocks = c.sections[2].blocks.filter(b => b.type !== 'box'); delete c.quiz.solution;
  const r = auditPackage(p); assert.deepEqual(r.issues, []); assert.doesNotMatch(r.warnings.join('\n'), /box/); assert.match(r.warnings.join('\n'), /沒有 quiz\.solution/); }

// CLI: default stays format-only with exit 0; --audit reports without failing; --strict fails on shallow material only.
const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-audit-')), goodFile = path.join(dir, 'good.json'), badFile = path.join(dir, 'bad.json'), shortFile = path.join(dir, 'short.json');
const bad = pkg(); bad.lessons[0].concepts.slice(3).forEach(c => { c.sections = c.sections.slice(0, 2); c.quiz.explanations[0] = '錯'; });
const short = pkg(); short.lessons[0].concepts.forEach(c => { c.sections = c.sections.slice(0, 2); });
fs.writeFileSync(goodFile, JSON.stringify(good)); fs.writeFileSync(badFile, JSON.stringify(bad)); fs.writeFileSync(shortFile, JSON.stringify(short));
try {
  let r = run(example('minimal-package.json')); assert.equal(r.status, 0); assert.match(r.stdout, /格式通過/); assert.doesNotMatch(r.stdout, /品質健檢/);
  r = run(badFile); assert.equal(r.status, 0);
  r = run('--audit', badFile); assert.equal(r.status, 0); assert.match(r.stdout, /品質健檢.*須修正/); assert.match(r.stdout, /! ch01-c04：篇幅偏短/); assert.match(r.stdout, /✗ ch01-c04：選項 A 解析過短/);
  r = run('--strict', badFile); assert.equal(r.status, 1); assert.match(r.stdout, /解析過短/);
  r = run('--strict', goodFile); assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /0 項須修正/);
  r = run('--strict', shortFile); assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /0 項須修正/); assert.match(r.stdout, /篇幅偏短/);
  r = run('--strict', example('teaching-style-package.json')); assert.equal(r.status, 0, r.stdout);
  r = run('--strict', '--track=stem', example('chalkboard-package.json')); assert.equal(r.status, 0, r.stdout);
  r = run('--bogus', example('minimal-package.json')); assert.equal(r.status, 1); assert.match(r.stderr, /用法/);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }

console.log('PASS: validatePackage unchanged for both examples; basic five-step lessons without practice pass auditPackage; short explanations, leaking hints and copied solution/shortcut are issues; short lessons, late-chapter shrink and missing solution/examShortcut are reminders only; boxes are optional; chalkboard and teaching-style examples stay clean; per-track explanation and shrink thresholds; auto track detection; CLI default/--audit/--strict exit codes.');
