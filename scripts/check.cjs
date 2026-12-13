"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const script = fs.readFileSync(path.join(root, "assets/app.js"), "utf8");
// Syntax-check every first-party browser script (vendored MathJax is skipped).
function scriptsIn(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "vendor" || entry.name === "node_modules" ? [] : scriptsIn(full);
    return entry.name.endsWith(".js") ? [full] : [];
  });
}
const checked = ["assets", "modules", "cloud"].flatMap(dir => scriptsIn(path.join(root, dir)));
for (const file of checked) {
  try { new vm.Script(fs.readFileSync(file, "utf8"), { filename: file }); }
  catch (error) { throw new Error("Syntax error in " + path.relative(root, file) + ": " + error.message); }
}
assert.ok(checked.length > 20, "Too few scripts found to syntax-check");
for (const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
  const target = match[1];
  if (/^[a-z]+:/i.test(target)) continue;
  const local = path.resolve(root, target.split("?")[0]);
  assert.ok(local.startsWith(root + path.sep), "Resource outside project");
  assert.ok(fs.existsSync(local), "Missing resource: " + target);
}
const buttons = [...html.matchAll(/data-page="([^"]+)"/g)].map(match => match[1]);
const panels = [...html.matchAll(/data-panel="([^"]+)"/g)].map(match => match[1]);
assert.deepEqual([...buttons].sort(), [...panels].sort(), "Navigation mismatch");
assert.ok(!script.includes("window.openai"), "Preview-only API found");
const { validatePackage } = require("../skills/blanktime-study-coach/scripts/validate-package.cjs");
const sample = JSON.parse(fs.readFileSync(path.join(root, "skills/blanktime-study-coach/examples/minimal-package.json"), "utf8"));
validatePackage(sample);
// Every ?v= must be the hash of its file and sw.js must list what the pages load (fix: node scripts/stamp.cjs).
const sw = require("child_process").spawnSync(process.execPath, [path.join(__dirname, "stamp.cjs"), "--check"], { encoding: "utf8" });
assert.equal(sw.status, 0, (sw.stderr || sw.stdout).trim());
console.log("Script syntax (" + checked.length + " files), page navigation, local links and sample package passed.");

