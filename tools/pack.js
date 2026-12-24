// Makes packages/Silver-Palace.zip, the download the hub gets Silver Palace from. Never packs its data folder.
//   node tools/pack.js
const fs = require("fs"), path = require("path"), cp = require("child_process"), crypto = require("crypto"), R = path.join(__dirname, ".."), P = path.join(R, "packages"), T = path.join(P, "tmp");
fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T, { recursive: true });
fs.cpSync(path.join(R, "silver-palace"), path.join(T, "silver-palace"), { recursive: true, filter: s => path.relative(path.join(R, "silver-palace"), s).split(path.sep)[0] !== "data" });
for (const b of ["Silver Palace.bat", "New Silver Palace link.bat"]) fs.copyFileSync(path.join(R, b), path.join(T, b));
const zip = path.join(P, "Silver-Palace.zip"); fs.rmSync(zip, { force: true });
cp.execFileSync("powershell.exe", ["-NoProfile", "-Command", "Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory($env:PK_FROM, $env:PK_TO)"], { env: { ...process.env, PK_FROM: T, PK_TO: zip }, stdio: "inherit" });
fs.rmSync(T, { recursive: true, force: true });
const b = fs.readFileSync(zip), v = fs.readFileSync(path.join(R, "silver-palace/version.txt"), "utf8").trim();
fs.writeFileSync(path.join(P, "index.json"), JSON.stringify({ sp: { version: v, sha256: crypto.createHash("sha256").update(b).digest("hex"), size: b.length } }, null, 1) + "\n");
console.log("Silver-Palace.zip", v, Math.round(b.length / 1024) + " KB");
