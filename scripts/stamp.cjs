#!/usr/bin/env node
/* Sets every ?v= in the pages to a short hash of the file it loads, then regenerates the sw.js precache list.
   node scripts/stamp.cjs          update pages and sw.js (run after changing any CSS/JS a page loads)
   node scripts/stamp.cjs --check  exit 1 if any ?v= or sw.js is out of date (run by check.cjs and the git hook)
   Page links (*.html?v=) are left alone: pages are always fetched fresh. */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const sw = require("./build-sw.cjs");

const root = path.resolve(__dirname, "..");
const hashOf = file => crypto.createHash("sha256").update(sw.contentOf(file)).digest("hex").slice(0, 8);

function stamp(page, html) {
  const changed = [];
  const text = html.replace(/\b(src|href)="([^"?#]+)\?([^"#]*)"/g, (whole, attr, ref, query) => {
    if (/^(?:[a-z]+:|\/\/)/i.test(ref) || ref.endsWith(".html") || !/(^|&)v=/.test(query)) return whole;
    const file = path.posix.normalize(path.posix.join(path.posix.dirname(page), ref));
    if (!fs.existsSync(path.join(root, file))) throw Error(page + ": missing " + ref);
    const next = query.replace(/(^|&)v=[^&]*/, "$1v=" + hashOf(file));
    if (next !== query) changed.push(ref);
    return attr + '="' + ref + "?" + next + '"';
  });
  return { text, changed };
}

function main(argv = process.argv) {
  const check = argv.includes("--check");
  let stale = 0;
  for (const page of sw.PAGES) {
    const full = path.join(root, page), raw = fs.readFileSync(full, "utf8"), crlf = raw.includes("\r\n");
    const { text, changed } = stamp(page, raw.replace(/\r\n/g, "\n"));
    if (!changed.length) continue;
    stale += changed.length;
    if (check) console.error(page + ": stale ?v= for " + changed.join(", "));
    else { fs.writeFileSync(full, crlf ? text.replace(/\n/g, "\r\n") : text); console.log(page + ": updated " + changed.length + " ?v="); }
  }
  if (check && stale) { console.error("Run node scripts/stamp.cjs"); process.exit(1); }
  sw.main(check ? ["--check"] : []);
}
if (require.main === module) main();
module.exports = { stamp, hashOf };
