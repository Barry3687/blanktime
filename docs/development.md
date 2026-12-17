# 開發、測試與離線快取

回到 [README](../README.md)。

## 本機預覽

```bash
python -m http.server 8765          # 一般預覽 http://127.0.0.1:8765/
python scripts/preview-offline.py   # 離線 CSP 預覽 http://127.0.0.1:8766/
python scripts/preview-auth.py      # 本機真實登入驗收（僅綁 127.0.0.1）
```

**一鍵完整測試**（以下全部，含瀏覽器回歸頁；`cloud-sql` 需要的 PGlite 第一次會自動裝到系統暫存資料夾，不進網站）：

```bash
node scripts/test-all.cjs              # 全部
node scripts/test-all.cjs --no-browser # 不跑瀏覽器回歸頁
```

每次推送到 `main` 時，GitHub Actions（`.github/workflows/test.yml`，公開倉庫免費）會在 Linux 上跑同一套並於 commit 旁顯示 ✓／✗；只通知結果，不影響 GitHub Pages 發布。

**Node 測試**（零外部依賴；`cloud-sql.test.cjs` 需另裝 `@electric-sql/pglite`）：

```bash
for f in scripts/*.test.cjs; do node "$f" || echo "FAIL $f"; done
node scripts/check.cjs              # 也檢查 ?v= 與 sw.js 快取清單是否跟上
node modules/learning/tests/core.test.js
node modules/learning/tests/figures.test.js
node skills/blanktime-course-schedule/scripts/validate-schedule.cjs skills/blanktime-course-schedule/examples/sample-schedule.json
```

**瀏覽器回歸頁**：`scripts/*.test.html`（共 22 份），可手動於預覽中開啟，或一次跑完（自動啟動離線預覽與無頭 Chrome，`CHROME_PATH` 可指定瀏覽器；檢查 PASS、Console 錯誤、外部請求與 404）：

```bash
node scripts/run-browser-tests.cjs                           # 全部
node scripts/run-browser-tests.cjs weekly-browser.test.html  # 單份
```

## 版本號與離線快取

頁面引用的 `?v=` 是該檔內容的 8 碼雜湊，不手動改。改了任何頁面載入的 CSS／JS 後執行：

```bash
node scripts/stamp.cjs   # 更新各頁 ?v=，並重新產生 sw.js 快取清單與版本
```

`check.cjs` 會擋過期的 `?v=` 與清單。commit 前自動檢查（每份 clone 啟用一次）：`git config core.hooksPath .githooks`。`*.html?v=` 的頁面連結與學習模組相容舊資料的 `&v=` 白名單不在此列。

緊急停用離線快取：`node scripts/build-sw.cjs --disable` 後推送，所有人下次開網頁時快取清除、請求直接走網路；`--enable` 恢復。
