// Zips a folder. Paths inside get forward slashes, as the zip format asks: Windows' own CreateFromDirectory writes backslashes, and some unzip programs trip over those
const cp = require("child_process");
const PS = `$ErrorActionPreference = "Stop"; Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$from = (Get-Item -LiteralPath $env:PK_FROM).FullName.TrimEnd("\\"); $z = [IO.Compression.ZipFile]::Open($env:PK_TO, "Create")
try { foreach ($f in Get-ChildItem -LiteralPath $from -Recurse -File -Force) { [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z, $f.FullName, $f.FullName.Substring($from.Length + 1).Replace("\\", "/"), "Optimal") } } finally { $z.Dispose() }`;
module.exports = (from, to) => cp.execFileSync("powershell.exe", ["-NoProfile", "-Command", PS], { env: { ...process.env, PK_FROM: from, PK_TO: to }, stdio: "inherit" });
