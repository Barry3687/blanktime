#!/usr/bin/env node
/* Runs the full suite listed in README: every scripts/*.test.cjs (cloud-sql with a temporary PGlite),
   check.cjs, the learning module tests, the schedule validator and all browser regression pages.
   node scripts/test-all.cjs              everything
   node scripts/test-all.cjs --no-browser skip the headless Chrome pages
   PGlite: BLANKTIME_PGLITE=/path/to/pglite/dist/index.cjs, else installed once under the OS temp folder. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const root = path.resolve(__dirname, "..");
const PGLITE_VERSION = "0.6.0";
const results = [];
function run(label, args, options = {}) {
  const start = Date.now();
  const out = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8", ...options });
  const ok = out.status === 0;
  results.push({ label, ok });
  const seconds = ((Date.now() - start) / 1000).toFixed(1);
  console.log((ok ? "PASS " : "FAIL ") + label + " (" + seconds + "s)");
  if (!ok || options.show) process.stdout.write(indent((out.stdout || "") + (out.stderr || "")));
  return ok;
}
const indent = text => text.trim() ? text.trim().split("\n").slice(-40).map(line => "     " + line).join("\n") + "\n" : "";

function pglite() {
  if (process.env.BLANKTIME_PGLITE) return process.env.BLANKTIME_PGLITE;
  const dir = path.join(os.tmpdir(), "blanktime-pglite-" + PGLITE_VERSION), entry = path.join(dir, "node_modules/@electric-sql/pglite/dist/index.cjs");
  if (fs.existsSync(entry)) return entry;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "package.json"), '{"private":true}');
  console.log("Installing @electric-sql/pglite@" + PGLITE_VERSION + " into " + dir + " (test-only, not part of the site)");
  // A fixed command string: Windows needs a shell to run npm.cmd.
  const npm = spawnSync("npm install --no-audit --no-fund --silent @electric-sql/pglite@" + PGLITE_VERSION, { cwd: dir, encoding: "utf8", shell: true });
  if (npm.status !== 0 || !fs.existsSync(entry)) { console.log(indent((npm.stdout || "") + (npm.stderr || ""))); return null; }
  return entry;
}

for (const file of fs.readdirSync(__dirname).filter(name => name.endsWith(".test.cjs")).sort()) {
  if (file === "cloud-sql.test.cjs") {
    const entry = pglite();
    if (entry) run(file, [path.join(__dirname, file), entry]);
    else { results.push({ label: file, ok: false }); console.log("FAIL " + file + " (PGlite could not be installed)"); }
  } else run(file, [path.join(__dirname, file)]);
}
run("check.cjs", ["scripts/check.cjs"]);
run("learning core.test.js", ["modules/learning/tests/core.test.js"]);
run("learning figures.test.js", ["modules/learning/tests/figures.test.js"]);
run("validate-schedule sample", ["skills/blanktime-course-schedule/scripts/validate-schedule.cjs", "skills/blanktime-course-schedule/examples/sample-schedule.json"]);
if (!process.argv.includes("--no-browser")) run("browser regression pages", ["scripts/run-browser-tests.cjs"], { show: true, stdio: ["ignore", "pipe", "pipe"] });

const failed = results.filter(row => !row.ok);
console.log("\n" + (results.length - failed.length) + " / " + results.length + " passed" + (failed.length ? "; failed: " + failed.map(row => row.label).join(", ") : ""));
process.exitCode = failed.length ? 1 : 0;
