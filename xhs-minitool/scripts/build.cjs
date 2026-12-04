"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const babel = require("@babel/core");

const root = path.join(__dirname, "..");
const src = path.join(root, "src");
const out = path.join(root, "package");
const zipPath = path.join(root, "world-cube-xhs.zip");

const PACKAGE_FILES = [
  "index.html",
  "styles.css",
  "fonts/lxgw-wenkai-regular.woff2",
  "fonts/lxgw-wenkai-medium.woff2",
  "ornament.svg",
  "polyfills.js",
  "xhs-host.js",
  "cube-state.js",
  "ground-camera.js",
  "ground-water.js",
  "ground-valley.js",
  "ground-night.js",
  "ground-natural.js",
  "ground-surfaces.js",
  "suite-catalog.js",
  "cube-habitats.js",
  "habitat-renderer.js",
  "habitat-framing.js",
  "cube.js",
  "campaign.js",
  "stage-backdrop.js",
  "eastern-world.js",
  "ground-eastern.js",
  "fantasy-world.js",
  "ground-fantasy.js",
  "civilization-world.js",
  "ground-civilizations.js"
];

function cleanDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

function transpileJs(filename, code) {
  if (filename === "polyfills.js") return code;
  const result = babel.transformSync(code, {
    filename,
    sourceType: "script",
    babelrc: false,
    configFile: false,
    compact: false,
    comments: true,
    presets: [
      [
        "@babel/preset-env",
        {
          targets: { chrome: "61" },
          modules: false,
          bugfixes: true,
          shippedProposals: false,
          include: ["transform-object-rest-spread"]
        }
      ]
    ]
  });
  if (!result || typeof result.code !== "string") {
    throw new Error("Babel produced no code for " + filename);
  }
  return result.code;
}

function writeZip() {
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
  const script = [
    "import zipfile, os, sys",
    "zip_path = sys.argv[1]",
    "root = sys.argv[2]",
    "names = sys.argv[3:]",
    "with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED) as z:",
    "    for name in names:",
    "        z.write(os.path.join(root, name), name.replace(os.sep, '/'))"
  ].join("\n");
  execFileSync("python3", ["-c", script, zipPath, out].concat(PACKAGE_FILES), { stdio: "inherit" });
}

function build() {
  cleanDir(out);
  const BINARY_EXT = new Set([".webp", ".png", ".jpg", ".jpeg", ".gif", ".woff", ".woff2"]);
  for (const file of PACKAGE_FILES) {
    const input = path.join(src, file);
    if (!fs.existsSync(input)) throw new Error("Missing source file: " + file);
    const dest = path.join(out, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const ext = path.extname(file).toLowerCase();
    if (BINARY_EXT.has(ext)) {
      fs.copyFileSync(input, dest);
      continue;
    }
    const raw = fs.readFileSync(input, "utf8");
    const output = file.endsWith(".js") ? transpileJs(file, raw) : raw;
    fs.writeFileSync(dest, output);
  }
  writeZip();
  const zipStat = fs.statSync(zipPath);
  const dirBytes = PACKAGE_FILES.reduce((sum, file) => sum + fs.statSync(path.join(out, file)).size, 0);
  console.log(JSON.stringify({
    out,
    zip: zipPath,
    files: PACKAGE_FILES.length,
    uncompressedBytes: dirBytes,
    zipBytes: zipStat.size
  }, null, 2));
}

build();
