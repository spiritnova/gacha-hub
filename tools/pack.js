// Makes the downloads the hub gets its own trackers from: packages/*.zip. Never packs a game's data folder.
//   node tools/pack.js
const fs = require("fs"), path = require("path"), cp = require("child_process"), crypto = require("crypto"), R = path.join(__dirname, ".."), P = path.join(R, "packages"), T = path.join(P, "tmp");
const BATS = { sp: ["Silver Palace.bat", "New Silver Palace link.bat"], zzz: ["Zenless Zone Zero.bat"] }, index = {};
for (const g of JSON.parse(fs.readFileSync(path.join(R, "catalog.json"), "utf8")).games.filter(g => !g.repo)) {
  const from = path.join(R, g.folder), zip = path.join(P, g.asset);
  fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T, { recursive: true });
  fs.cpSync(from, path.join(T, g.folder), { recursive: true, filter: s => path.relative(from, s).split(path.sep)[0] !== "data" });
  for (const b of BATS[g.id]) fs.copyFileSync(path.join(R, b), path.join(T, b));
  fs.rmSync(zip, { force: true });
  cp.execFileSync("powershell.exe", ["-NoProfile", "-Command", "Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory($env:PK_FROM, $env:PK_TO)"], { env: { ...process.env, PK_FROM: T, PK_TO: zip }, stdio: "inherit" });
  const b = fs.readFileSync(zip), v = fs.readFileSync(path.join(from, "version.txt"), "utf8").trim();
  index[g.id] = { version: v, sha256: crypto.createHash("sha256").update(b).digest("hex"), size: b.length };
  console.log(g.asset, v, Math.round(b.length / 1024) + " KB");
}
fs.rmSync(T, { recursive: true, force: true }); fs.writeFileSync(path.join(P, "index.json"), JSON.stringify(index, null, 1) + "\n");
