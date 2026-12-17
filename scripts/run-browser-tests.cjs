#!/usr/bin/env node
/* Runs scripts/*.test.html in headless Chrome over the offline CSP preview (port 8766).
   A page passes only if #result starts with PASS and it logged no console error, external request or HTTP >= 400.
   Usage: node scripts/run-browser-tests.cjs [weekly-browser.test.html ...]   (CHROME_PATH overrides the browser)
   A page may set window.__btServer = 'stop' | 'start' to take the preview server down and back up (a real
   network outage for offline tests); the runner answers in window.__btServerState. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const root = path.resolve(__dirname, "..");
const ORIGIN = "http://127.0.0.1:8766";
const CDP_PORT = 9333;
const PAGE_TIMEOUT = 180000;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ];
  const found = candidates.find(file => file && fs.existsSync(file));
  if (!found) throw Error("找不到 Chrome／Edge，請設定 CHROME_PATH");
  return found;
}

async function reachable(url) {
  // Read the body to the end: an unread body left open when the Python server closes the socket can trip an undici assert and crash the runner.
  try { const response = await fetch(url); await response.arrayBuffer(); return true; } catch { return false; }
}

async function waitFor(check, label, ms = 15000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await check();
    if (value) return value;
    await sleep(200);
  }
  throw Error(label + " 啟動逾時");
}

async function main() {
  const pages = process.argv.slice(2).length
    ? process.argv.slice(2).map(name => path.basename(name))
    : fs.readdirSync(__dirname).filter(name => name.endsWith(".test.html")).sort();

  let server = null, ownServer = false;
  const startServer = async () => {
    server = spawn(process.platform === "win32" ? "python" : "python3", [path.join(__dirname, "preview-offline.py")], { cwd: root, stdio: "ignore" });
    await waitFor(() => reachable(ORIGIN + "/"), "離線預覽伺服器");
  };
  const stopServer = async () => {
    const exited = server.exitCode !== null ? Promise.resolve() : new Promise(resolve => server.once("exit", resolve));
    server.kill(); await Promise.race([exited, sleep(5000)]);
    await waitFor(async () => !await reachable(ORIGIN + "/"), "關閉預覽伺服器");
    server = null;
  };
  if (!await reachable(ORIGIN + "/")) { await startServer(); ownServer = true; }

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "blanktime-chrome-"));
  const chrome = spawn(findChrome(), ["--headless=new", "--remote-debugging-port=" + CDP_PORT, "--window-size=1440,900", "--no-first-run", "--no-default-browser-check", "--user-data-dir=" + profile, ...(process.env.CI ? ["--no-sandbox"] : []), "about:blank"], { stdio: "ignore" });

  let ws = null;
  let failures = 0;
  try {
    const version = await waitFor(async () => {
      try { return await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`)).json(); } catch { return null; }
    }, "Chrome 偵錯介面");
    ws = new WebSocket(version.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

    let nextId = 0;
    const pending = new Map();
    const listeners = new Set();
    ws.onmessage = event => {
      const message = JSON.parse(event.data);
      if (message.id && pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
      else listeners.forEach(listener => listener(message));
    };
    const send = (method, params = {}, sessionId) => new Promise(resolve => {
      const id = ++nextId;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });

    for (const page of pages) {
      const { result: { targetId } } = await send("Target.createTarget", { url: "about:blank" });
      const { result: { sessionId } } = await send("Target.attachToTarget", { targetId, flatten: true });
      const errors = [], external = [], http = [];
      const listener = ({ method, params, sessionId: from }) => {
        if (from !== sessionId) return;
        if (method === "Runtime.exceptionThrown") errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
        if (method === "Runtime.consoleAPICalled" && params.type === "error") errors.push(params.args.map(arg => arg.value ?? arg.description).join(" "));
        if (method === "Log.entryAdded" && params.entry.level === "error") errors.push(`${params.entry.text} ${params.entry.url || ""}`.trim());
        if (method === "Network.requestWillBeSent" && !/^(http:\/\/127\.0\.0\.1:8766\/|data:|blob:|about:)/.test(params.request.url)) external.push(params.request.url);
        if (method === "Network.responseReceived" && params.response.status >= 400) http.push(`${params.response.status} ${params.response.url}`);
      };
      listeners.add(listener);
      for (const domain of ["Runtime", "Log", "Network", "Page"]) await send(domain + ".enable", {}, sessionId);
      // Background tabs never get focus; several pages assert on focus or visibility.
      await send("Emulation.setFocusEmulationEnabled", { enabled: true }, sessionId);
      await send("Page.navigate", { url: `${ORIGIN}/scripts/${page}` }, sessionId);

      let text = "";
      const start = Date.now();
      while (Date.now() - start < PAGE_TIMEOUT) {
        await sleep(500);
        const reply = await send("Runtime.evaluate", { expression: "(document.getElementById('result')||{}).textContent||''", returnByValue: true }, sessionId);
        text = String(reply.result?.result?.value || "").trim();
        if (/^(PASS|FAIL)/.test(text)) break;
        const ask = String((await send("Runtime.evaluate", { expression: "window.__btServer||''", returnByValue: true }, sessionId)).result?.result?.value || "");
        if (ask) {
          let state;
          if (!ownServer) state = "unavailable";
          else if (ask === "stop") { if (server) await stopServer(); state = "stopped"; }
          else if (ask === "start") { if (!server) await startServer(); state = "started"; }
          await send("Runtime.evaluate", { expression: "window.__btServer='';window.__btServerState=" + JSON.stringify(state || "unknown") }, sessionId);
        }
      }
      if (!/^(PASS|FAIL)/.test(text)) text = "TIMEOUT " + text;

      const ok = text.startsWith("PASS") && !errors.length && !external.length && !http.length;
      if (!ok) failures++;
      const extra = [
        errors.length && "Console: " + errors.slice(0, 3).join(" ; "),
        external.length && "外部請求: " + external.slice(0, 3).join(" , "),
        http.length && "HTTP: " + http.slice(0, 3).join(" , ")
      ].filter(Boolean);
      console.log(`${ok ? "PASS" : "FAIL"} ${page}  ${text.slice(0, 120)}${extra.length ? "\n     " + extra.join("\n     ") : ""}`);
      listeners.delete(listener);
      await send("Target.closeTarget", { targetId });
      if (ownServer && !server) await startServer();
    }
  } finally {
    ws?.close();
    // Chrome keeps its profile locked until the process has exited; cleanup is best-effort.
    const exited = chrome.exitCode !== null ? Promise.resolve() : new Promise(resolve => chrome.once("exit", resolve));
    chrome.kill();
    server?.kill();
    await Promise.race([exited, sleep(5000)]);
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); }
    catch (error) { console.warn("暫存瀏覽器資料夾未刪除：" + profile + "（" + error.code + "）"); }
  }
  console.log(`${pages.length - failures} / ${pages.length} 份瀏覽器回歸頁通過`);
  process.exitCode = failures ? 1 : 0;
}

main().catch(error => { console.error(error); process.exitCode = 1; });
