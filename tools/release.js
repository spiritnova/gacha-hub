// Makes release/Gacha-Hub.zip: what people download, and what the hub's own updater installs. Puts nothing online.
//   node tools/release.js            the version is the one in hub.json; raise it there first (the tag on GitHub must match: v1.0.1)
// Only what is listed here goes in, so your settings, pulls and pictures can't. It stops if something personal is in one of the files.
const fs = require("fs"), path = require("path"), cp = require("child_process"), crypto = require("crypto"), os = require("os");
const R = path.join(__dirname, ".."), OUT = path.join(R, "release"), T = path.join(OUT, "tmp"), TOP = path.join(T, "Gacha Hub");
const FILES = ["Gacha Hub.bat", "Update Gacha Hub.bat", "README.txt", "LICENSE.txt", "hub.html", "hub.json", "gacha-hub.ps1", "hub-link.ps1", "catalog.json", "packages/index.json", "packages/Silver-Palace.zip", "packages/Zenless-Zone-Zero.zip"], DIRS = ["shared"];
const stop = m => { console.error("STOPPED: " + m); fs.rmSync(T, { recursive: true, force: true }); process.exit(1); };
for (const t of ["make-css.js", "pack.js"]) cp.execFileSync(process.execPath, [path.join(__dirname, t)], { stdio: "inherit" });

const walk = d => fs.readdirSync(path.join(R, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + "/" + e.name) : [d + "/" + e.name]);
const list = [...FILES, ...DIRS.flatMap(walk)].sort(), hub = JSON.parse(fs.readFileSync(path.join(R, "hub.json"), "utf8"));
if (!/^\d+\.\d+\.\d+$/.test(hub.version)) stop("the version in hub.json has to look like 1.0.0");
fs.rmSync(OUT, { recursive: true, force: true });
for (const f of list) { if (!fs.existsSync(path.join(R, f))) stop(f + " is missing"); const to = path.join(TOP, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(R, f), to); }
fs.writeFileSync(path.join(TOP, "hub.json"), JSON.stringify({ ...hub, files: list }, null, 1) + "\n");

// nothing personal: this PC's paths, your UIDs, a Silver Palace link, a secret key, an e-mail address. the trackers' own files are looked at too
const uids = [];
for (const f of ["silver-palace/data/data.js", "zzz/data/data.js"]) { try { uids.push(...(fs.readFileSync(path.join(R, f), "utf8").match(/"uid":"?(\d{6,})/) || []).slice(1)); } catch (e) { } }
const BAD = [[new RegExp("[\\\\/]Users[\\\\/]+" + os.userInfo().username, "i"), "a path of this PC"], [/pool_\d+=[\w-]{8,}/, "a Silver Palace link"], [/authkey=[\w%+/-]{40,}/, "a Zenless Zone Zero link"], [/sb_secret_|service_role/, "a secret key"], [/[\w.+-]+@[\w-]+\.(com|net|org)\b/, "an e-mail address"], ...uids.map(u => [new RegExp(u), "your UID"])];
const sp = ["silver-palace", "zzz"].flatMap(g => fs.readdirSync(path.join(R, g), { withFileTypes: true }).filter(e => e.name !== "data").flatMap(e => e.isDirectory() ? walk(g + "/" + e.name) : [g + "/" + e.name]));
for (const f of [...list, ...sp].filter(f => !/\.zip$/.test(f))) { const s = fs.readFileSync(path.join(R, f), "utf8"); for (const [re, what] of BAD) if (re.test(s)) stop(`${f} has ${what} in it`); }

const zip = path.join(OUT, hub.asset);
cp.execFileSync("powershell.exe", ["-NoProfile", "-Command", "Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory($env:PK_FROM, $env:PK_TO)"], { env: { ...process.env, PK_FROM: T, PK_TO: zip }, stdio: "inherit" });
fs.rmSync(T, { recursive: true, force: true });
const b = fs.readFileSync(zip); console.log(`${hub.asset} ${hub.version}  ${list.length} files  ${Math.round(b.length / 1024)} KB  sha256 ${crypto.createHash("sha256").update(b).digest("hex")}`);
