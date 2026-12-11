// 教材多檔匯入：讀 .zip（純瀏覽器原生 DecompressionStream，不外連）並把多份教材合成一份再走原本的預覽／確認流程。
(scope => {
  'use strict';
  const MAX_FILE = 5 * 1024 * 1024, MAX_ZIP = 20 * 1024 * 1024, MAX_FILES = 64, MAX_TOTAL = 20 * 1024 * 1024;
  const isPackageName = name => /\.(json|txt)$/i.test(name);
  function decodeName(bytes, utf8) {
    if (utf8) return new TextDecoder('utf-8').decode(bytes);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { try { return new TextDecoder('big5').decode(bytes); } catch { return new TextDecoder('utf-8').decode(bytes); } }
  }
  async function inflate(bytes) {
    if (typeof DecompressionStream === 'undefined') throw Error('這個瀏覽器不支援解壓縮，請改選解壓後的 .json 檔案');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  // 只讀中央目錄列出的 .json／.txt；略過資料夾、__MACOSX 與隱藏檔。
  async function readZip(buffer) {
    const bytes = new Uint8Array(buffer), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (bytes.byteLength > MAX_ZIP) throw Error('壓縮檔請小於 20 MB');
    let end = -1;
    for (let i = bytes.byteLength - 22; i >= Math.max(0, bytes.byteLength - 22 - 65535); i--) if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw Error('不是有效的 .zip 壓縮檔');
    const count = view.getUint16(end + 10, true); let offset = view.getUint32(end + 16, true);
    const files = []; let total = 0;
    for (let n = 0; n < count; n++) {
      if (offset + 46 > bytes.byteLength || view.getUint32(offset, true) !== 0x02014b50) throw Error('壓縮檔目錄損壞');
      const flags = view.getUint16(offset + 8, true), method = view.getUint16(offset + 10, true), size = view.getUint32(offset + 20, true), rawSize = view.getUint32(offset + 24, true);
      const nameLen = view.getUint16(offset + 28, true), extraLen = view.getUint16(offset + 30, true), commentLen = view.getUint16(offset + 32, true), local = view.getUint32(offset + 42, true);
      const path = decodeName(bytes.subarray(offset + 46, offset + 46 + nameLen), (flags & 0x800) !== 0);
      offset += 46 + nameLen + extraLen + commentLen;
      const name = path.split(/[\\/]/).pop();
      if (path.endsWith('/') || /(^|[\\/])__MACOSX[\\/]/.test(path) || name.startsWith('.') || !isPackageName(name)) continue;
      if (flags & 1) throw Error('「' + name + '」有密碼保護，請改用未加密的壓縮檔');
      if (rawSize > MAX_FILE) throw Error('「' + name + '」超過 5 MB；較大的課程請分章整理');
      if ((total += rawSize) > MAX_TOTAL) throw Error('壓縮檔內教材合計請小於 20 MB');
      if (files.length >= MAX_FILES) throw Error('一次最多匯入 ' + MAX_FILES + ' 份教材檔案');
      if (view.getUint32(local, true) !== 0x04034b50) throw Error('壓縮檔內容損壞');
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true), data = bytes.subarray(start, start + size);
      let out;
      if (method === 0) out = data; else if (method === 8) out = await inflate(data); else throw Error('「' + name + '」的壓縮方式不支援，請用一般 zip 壓縮');
      if (out.byteLength > MAX_FILE) throw Error('「' + name + '」超過 5 MB；較大的課程請分章整理');
      files.push({ name, text: new TextDecoder('utf-8').decode(out) });
    }
    if (!files.length) throw Error('壓縮檔裡沒有 .json 或 .txt 教材檔案');
    return files;
  }
  // 逐一讀入選取的檔案；.zip 會展開。回傳依檔名自然排序的 {name,text}。
  async function readFiles(list) {
    const files = []; let total = 0;
    for (const file of list) {
      if (/\.zip$/i.test(file.name)) { if (file.size > MAX_ZIP) throw Error('壓縮檔請小於 20 MB'); files.push(...await readZip(await file.arrayBuffer())); }
      else if (isPackageName(file.name)) { if (file.size > MAX_FILE) throw Error('「' + file.name + '」超過 5 MB；較大的課程請分章整理'); files.push({ name: file.name, text: await file.text() }); }
      else throw Error('「' + file.name + '」不是教材檔案；請選擇 .json、.txt 或 .zip');
      if (files.length > MAX_FILES) throw Error('一次最多匯入 ' + MAX_FILES + ' 份教材檔案');
    }
    for (const f of files) if ((total += f.text.length) > MAX_TOTAL) throw Error('教材合計請小於 20 MB');
    return files.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant', { numeric: true }));
  }
  // 多份同課程教材合成一份：章節依章號排序、同章重複即報錯、提醒去重、序號取最大。
  function combine(files, core, useFileName = true) {
    const parsed = files.map(f => {
      let pkg; try { pkg = core.normalizePackage(core.extractPackageJson(f.text)); } catch (e) { throw Error('「' + f.name + '」：' + e.message); }
      if (!pkg || !Array.isArray(pkg.lessons) || !Array.isArray(pkg.study)) throw Error('「' + f.name + '」不是完整的教材資料');
      return { name: f.name, pkg: useFileName ? core.useChapterFilename(pkg, f.name) : pkg };
    });
    if (parsed.length === 1) return parsed[0].pkg;
    const first = parsed[0].pkg, other = parsed.find(p => p.pkg.courseId !== first.courseId);
    if (other) throw Error('「' + other.name + '」屬於另一門課（' + other.pkg.courseId + '），與「' + parsed[0].name + '」（' + first.courseId + '）不同；一次只能匯入同一門課的教材');
    const seen = new Map(), lessons = [], study = new Map(), warnings = [];
    for (const { name, pkg } of parsed) {
      for (const lesson of pkg.lessons) { if (seen.has(lesson.id)) throw Error('章節「' + lesson.id + '」同時出現在「' + seen.get(lesson.id) + '」與「' + name + '」，請只留一份'); seen.set(lesson.id, name); lessons.push(lesson); }
      for (const chapter of pkg.study) study.set(chapter.chapterId, chapter);
      for (const w of pkg.warnings || []) if (!warnings.includes(w)) warnings.push(w);
    }
    const prefix = id => Number(String(id).match(/^ch(\d+)-/)?.[1] ?? Infinity);
    lessons.sort((a, b) => prefix(a.id) - prefix(b.id));
    return { ...first, revision: Math.max(...parsed.map(p => Number(p.pkg.revision) || 1)), warnings, lessons, study: lessons.map(l => study.get(l.id)).filter(Boolean) };
  }
  const api = { readZip, readFiles, combine };
  if (typeof module !== 'undefined') module.exports = api; else scope.BlanktimePackageFiles = api;
})(typeof window === 'undefined' ? globalThis : window);
