"use strict";

const fs = require("fs");
const path = require("path");
const acorn = require("acorn");

const root = path.join(__dirname, "..");
const out = path.join(root, "package");
const zipPath = path.join(root, "world-cube-xhs.zip");
const ALLOWED = new Set([".html", ".css", ".js", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".woff", ".woff2", ".json"]);
const REQUIRED_JS = [
  "index.html",
  "polyfills.js",
  "xhs-host.js",
  "cube.js",
  "campaign.js",
  "eastern-world.js",
  "ground-eastern.js",
  "fantasy-world.js",
  "ground-fantasy.js",
  "civilization-world.js",
  "ground-civilizations.js"
];
const FORBIDDEN_BASENAME = /\.(flac|mp3|mp4|wav|ogg|map)$/i;
const problems = [];
const notes = [];

function walk(dir, acc) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

if (!fs.existsSync(out)) {
  console.error("package/ is missing; run npm run build first");
  process.exit(1);
}

const files = walk(out, []);
const relative = files.map((file) => path.relative(out, file));
if (!relative.includes("index.html")) problems.push("package is missing index.html at the root");
const htmlFiles = relative.filter((file) => file.endsWith(".html"));
if (htmlFiles.length !== 1) problems.push("expected exactly one HTML file, found " + htmlFiles.join(", "));
if (htmlFiles.some((file) => file !== "index.html")) problems.push("HTML entry is not zip-root index.html");

for (const name of REQUIRED_JS) {
  if (!relative.includes(name)) problems.push("missing required package file: " + name);
}

for (const file of relative) {
  const ext = path.extname(file).toLowerCase();
  if (FORBIDDEN_BASENAME.test(file)) problems.push("forbidden media/map file in package: " + file);
  if (!ALLOWED.has(ext)) problems.push("non-whitelist extension: " + file);
}

const html = fs.readFileSync(path.join(out, "index.html"), "utf8");
if (/type\s*=\s*["']module["']/.test(html)) problems.push("index.html uses type=module");
if (/<script(?![^>]*src=)[^>]*>\s*\S/i.test(html)) problems.push("index.html appears to contain an inline script");
if (/\son\w+\s*=/.test(html)) problems.push("index.html appears to contain an inline event handler");
if (/<base\b/i.test(html)) problems.push("index.html contains <base>");
if (!/src="\.\/polyfills\.js"/.test(html)) problems.push("polyfills.js is not referenced from index.html");
if (html.includes("frame-sampler.js")) problems.push("diagnostics frame-sampler should stay out of the entry HTML");

for (const file of relative.filter((name) => name.endsWith(".js"))) {
  const code = fs.readFileSync(path.join(out, file), "utf8");
  if (/\btype\s*=\s*["']module["']/.test(code)) problems.push(file + " mentions type=module");
  if (/\bimport\s+['"]/.test(code) || /\bimport\s*\{/.test(code) || /\bimport\s+\w+\s+from\b/.test(code)) {
    problems.push(file + " contains import");
  }
  if (/\bexport\s+(default|const|let|var|function|class|\{|\*)/.test(code)) {
    problems.push(file + " contains export");
  }
  if (/\beval\s*\(/.test(code) || /\bnew Function\s*\(/.test(code)) problems.push(file + " contains eval/new Function");
  if (/\bfetch\s*\(/.test(code) || /\bXMLHttpRequest\b/.test(code)) problems.push(file + " contains fetch/XHR");
  if (/\.flac\b/.test(code)) problems.push(file + " references flac");
  try {
    acorn.parse(code, { ecmaVersion: 2017, sourceType: "script" });
  } catch (err) {
    problems.push(file + " failed ES2017 parse: " + err.message);
  }
}

const zipBytes = fs.existsSync(zipPath) ? fs.statSync(zipPath).size : 0;
const dirBytes = files.reduce((sum, file) => sum + fs.statSync(file).size, 0);
if (zipBytes > 10 * 1024 * 1024) problems.push("zip exceeds historical 10 MiB cap");
if (zipBytes > 2 * 1024 * 1024) notes.push("zip is larger than the historical 2 MiB performance target");
notes.push("zipBytes=" + zipBytes);
notes.push("uncompressedBytes=" + dirBytes);
notes.push("fileCount=" + files.length);
notes.push("This is a local structure/syntax/size check, not an official Skill audit.");

const result = { ok: problems.length === 0, problems, notes, zip: zipPath, zipBytes, uncompressedBytes: dirBytes };
console.log(JSON.stringify(result, null, 2));
if (problems.length) process.exit(1);
