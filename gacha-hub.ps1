# Gacha Hub: your gacha trackers in one place. Updates the ones you added and opens the hub.
#   -Page hub | silver-palace | zzz   which page to open; a game's page only updates that game     -NoOpen   only update
#   -NewLink   get new Silver Palace keys from the game first     -Import file   add a Zenless Zone Zero backup from another tracker
#   -Do pulls  -Games "zzz"   reads new pulls: the Update pulls button on a tracker
#   -Do add | remove | update | start  -Games "wuwa,sp"   what the buttons on the Games page do (hub-link.ps1 calls this)
#   -Do update -Games hub   updates the hub itself; the new version then starts itself with -Do finish
# The games it knows are in catalog.json. Which ones you added is in settings.json. Every game keeps its own data in its own folder.
param([string]$Page = "hub", [switch]$NoOpen, [switch]$NewLink, [string]$Link = "", [string]$Import = "", [ValidateSet("", "add", "remove", "update", "start", "pulls", "finish")][string]$Do = "", [string]$Games = "", [switch]$NoRegister)
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$root = $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Write-Text([string]$path, [string]$text) { $tmp = "$path.tmp"; [IO.File]::WriteAllText($tmp, $text, $utf8); Move-Item -LiteralPath $tmp -Destination $path -Force }
function Read-Json([string]$path) { if (Test-Path -LiteralPath $path) { try { return ([IO.File]::ReadAllText($path, $utf8) | ConvertFrom-Json) } catch { Write-Host "Could not read $path" -ForegroundColor Yellow } } return $null }
$catalog = @((Read-Json (Join-Path $root "catalog.json")).games)
$hub = Read-Json (Join-Path $root "hub.json"); if (-not $hub) { $hub = [pscustomobject]@{ version = "0"; repo = ""; asset = ""; files = @() } }
$hub | Add-Member -Force -NotePropertyMembers @{ id = "hub"; name = "Gacha Hub" }

# ---------------------------------------------------------------- which games you added
# { games: { <id>: { added, by: "hub" (downloaded by the hub) | "found" (was on this PC already), folder, version, files } } }
$setFile = Join-Path $root "settings.json"; $mine = @{}
function Read-Settings {
    $s = Read-Json $setFile
    if (-not $s -and (Test-Path -LiteralPath $setFile)) { throw "settings.json could not be read, so nothing was changed." }
    foreach ($c in $catalog) {
        $o = $(if ($s -and $s.games) { $s.games.($c.id) } else { $null })
        $g = @{ added = $false; by = ""; folder = ""; version = ""; files = @() }
        if ($o) { $g.added = [bool]$o.added; $g.by = [string]$o.by; $g.folder = [string]$o.folder; $g.version = [string]$o.version; $g.files = @($o.files | ForEach-Object { [string]$_ }) }
        elseif ($s -and -not $s.games) {   # from before games could be picked: all of them were in
            $g.added = $true; $g.by = "found"; if ($s.($c.id)) { $g.folder = [string]$s.($c.id) }
        }
        $mine[$c.id] = $g
    }
}
function Save-Settings {
    $o = [ordered]@{}; foreach ($c in $catalog) { $g = $mine[$c.id]; $o[$c.id] = [ordered]@{ added = $g.added; by = $g.by; folder = $g.folder; version = $g.version; files = @($g.files) } }
    Write-Text $setFile ([ordered]@{ games = $o } | ConvertTo-Json -Depth 5)
}
# The folder a game is in ("" when it isn't on this PC). $c.into is its folder inside the hub; "" means it is part of the hub's own folder.
function Get-GameDir($c) {
    $dirs = @(); if ($mine[$c.id].folder) { $dirs += $mine[$c.id].folder }
    $dirs += $(if ($c.into) { Join-Path $root $c.into } else { $root })
    foreach ($d in $dirs) { if (Test-Path -LiteralPath (Join-Path $d $c.main)) { return $d } }
    if (-not $c.into) { return "" }
    $more = @()
    foreach ($base in (Split-Path $root), [Environment]::GetFolderPath("Desktop"), [Environment]::GetFolderPath("MyDocuments"), (Join-Path $env:USERPROFILE "Downloads")) {
        if ($base -and (Test-Path -LiteralPath $base)) { $more += @(Get-ChildItem -LiteralPath $base -Directory -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }) }
    }
    $hit = @($more | Where-Object { Test-Path -LiteralPath (Join-Path $_ $c.main) })
    $used = @($hit | Where-Object { Test-Path -LiteralPath (Join-Path $_ $c.page) })   # a copy that has been used comes before one that was only unpacked
    if ($used.Count) { return $used[0] }; if ($hit.Count) { return $hit[0] }; return ""
}
function Get-GameVersion($c, [string]$dir) {
    try { $m = [regex]::Match([IO.File]::ReadAllText((Join-Path $dir $c.versionIn)), $c.versionRe); if ($m.Success) { return $m.Groups[1].Value } } catch { }
    return ""
}

# ---------------------------------------------------------------- the newest version of a game: GitHub, or a package next to the hub
$cacheFile = Join-Path $root "releases.json"; $script:rel = $null
function Get-Release($c, [switch]$Now) {
    $p = Join-Path (Join-Path $root "packages") $c.asset; $ix = Read-Json (Join-Path $root "packages\index.json")
    if ($ix -and $ix.($c.id) -and (Test-Path -LiteralPath $p)) { $x = $ix.($c.id); return @{ version = [string]$x.version; sha = [string]$x.sha256; size = [long]$x.size; file = $p; url = "" } }
    if (-not $c.repo) { return $null }
    if ($null -eq $script:rel) { $script:rel = @{}; $j = Read-Json $cacheFile; if ($j) { foreach ($q in $j.PSObject.Properties) { $script:rel[$q.Name] = $q.Value } } }
    $o = $script:rel[$c.id]
    $fresh = $false; if ($o) { try { $fresh = ((Get-Date) - [datetime][string]$o.at).TotalHours -lt 12 } catch { } }
    if ($Now -or -not $fresh) {
        try {
            $r = Invoke-RestMethod -UseBasicParsing -Uri "https://api.github.com/repos/$($c.repo)/releases/latest" -TimeoutSec 15 -Headers @{ "User-Agent" = "Gacha-Hub"; Accept = "application/vnd.github+json" }
            $a = @($r.assets | Where-Object { $_.name -eq $c.asset })[0]
            if ($a) {
                $o = [pscustomobject]@{ at = (Get-Date).ToString("yyyy-MM-dd HH:mm"); version = ([string]$r.tag_name).TrimStart("v"); size = [long]$a.size; sha = ([string]$a.digest -replace '^sha256:', ''); url = [string]$a.browser_download_url }
                $script:rel[$c.id] = $o; Write-Text $cacheFile ($script:rel | ConvertTo-Json -Depth 4)
            }
        } catch {
            if ($_.Exception -is [Net.WebException] -and $_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 404) { return $null }   # nothing released yet
            if ($Now) { throw "GitHub can't be reached right now. Check your internet and try again." }
        }
    }
    if (-not $o) { return $null }
    if ([string]$o.url -notlike "https://github.com/$($c.repo)/releases/download/*") { return $null }
    return @{ version = [string]$o.version; sha = [string]$o.sha; size = [long]$o.size; file = ""; url = [string]$o.url }
}
function Test-Newer([string]$a, [string]$b) {
    $x = @([regex]::Matches($a, '\d+') | ForEach-Object { [int]$_.Value }); $y = @([regex]::Matches($b, '\d+') | ForEach-Object { [int]$_.Value })
    for ($i = 0; $i -lt [Math]::Max($x.Count, $y.Count); $i++) { $p = $(if ($i -lt $x.Count) { $x[$i] } else { 0 }); $q = $(if ($i -lt $y.Count) { $y[$i] } else { 0 }); if ($p -ne $q) { return $p -gt $q } }
    return $false
}

# ---------------------------------------------------------------- adding, updating, removing
# a path from a package or from settings.json, checked: inside the game's own place, and never its data
function Get-SafePath($c, [string]$base, [string]$rel) {
    $rel = $rel -replace '/', '\'; if (-not $rel -or $rel -match '(^|\\)\.\.?(\\|$)|^\\|:') { return "" }
    if ($rel -match '^\.git') { return "" }
    foreach ($k in @($c.keep)) { $k = $k -replace '/', '\'; if ($rel -eq $k -or $rel.StartsWith("$k\", [StringComparison]::OrdinalIgnoreCase)) { return "" } }
    if (-not $c.into -and -not ($rel.StartsWith("$($c.folder)\", [StringComparison]::OrdinalIgnoreCase) -or $rel -match '^[^\\]+\.bat$')) { return "" }   # shares the hub's folder: only its own subfolder and its .bat files
    $full = [IO.Path]::GetFullPath((Join-Path $base $rel)); if (-not $full.StartsWith($base.TrimEnd("\") + "\", [StringComparison]::OrdinalIgnoreCase)) { return "" }
    return $full
}
function Install-Game($c, [string]$base) {
    $r = Get-Release $c -Now; if (-not $r) { throw "$($c.name) can't be downloaded yet." }
    $tmp = Join-Path ([IO.Path]::GetTempPath()) ("hub-" + [guid]::NewGuid().ToString("N")); New-Item -ItemType Directory -Force $tmp | Out-Null
    try {
        $zip = Join-Path $tmp "game.zip"
        if ($r.file) { Copy-Item -LiteralPath $r.file -Destination $zip } else { Invoke-WebRequest -UseBasicParsing -Uri $r.url -OutFile $zip -TimeoutSec 300 -Headers @{ "User-Agent" = "Gacha-Hub" } }
        if ($r.sha -and (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $r.sha) { throw "The download of $($c.name) was damaged. Try again." }
        $ex = Join-Path $tmp "x"; Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory($zip, $ex)
        $src = $ex; if (-not (Test-Path -LiteralPath (Join-Path $src $c.main))) { $src = @(Get-ChildItem -LiteralPath $ex -Directory | Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName $c.main) } | ForEach-Object { $_.FullName })[0] }
        if (-not $src) { throw "The download of $($c.name) isn't complete. Try again." }
        $src = (Resolve-Path -LiteralPath $src).ProviderPath.TrimEnd("\"); $old = Join-Path $root "old-versions\$($c.id)"; $done = @()
        if (Test-Path -LiteralPath $old) { Remove-Item -LiteralPath $old -Recurse -Force }
        foreach ($f in @(Get-ChildItem -LiteralPath $src -Recurse -File)) {
            $rel = $f.FullName.Substring($src.Length + 1); $to = Get-SafePath $c $base $rel; if (-not $to) { continue }
            if (Test-Path -LiteralPath $to) { $b = Join-Path $old $rel; New-Item -ItemType Directory -Force (Split-Path $b) | Out-Null; Copy-Item -LiteralPath $to -Destination $b -Force }
            New-Item -ItemType Directory -Force (Split-Path $to) | Out-Null; Copy-Item -LiteralPath $f.FullName -Destination $to -Force; $done += $rel
        }
        $g = $mine[$c.id]; $g.files = @(@($g.files) + $done | Select-Object -Unique); $g.by = "hub"; $g.folder = $(if ($c.into) { $base } else { "" }); $g.version = $r.version
    } finally { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
function Add-Game($c) {
    $dir = Get-GameDir $c; $g = $mine[$c.id]
    if ($dir) { if ($g.by -ne "hub") { $g.by = "found" }; $g.folder = $(if ($c.into) { $dir } else { "" }) }   # it's here already: nothing to download
    else { Set-HubStatus "busy" "Downloading $($c.name)..." $c.id; Install-Game $c $(if ($c.into) { Join-Path $root $c.into } else { $root }) }
    $g.added = $true; Save-Settings
    if ($c.script) { Set-HubStatus "busy" "Getting $($c.name) ready..." $c.id; [void](Invoke-GameScript $c) }
}
# Only what the hub downloaded is deleted, and never a game's data. A game that was on this PC already is only taken off the list.
function Remove-Game($c) {
    $g = $mine[$c.id]; $dir = Get-GameDir $c
    if ($g.by -eq "hub" -and $dir -and -not (Test-Path -LiteralPath (Join-Path $dir ".git"))) {
        $dirs = @{}
        foreach ($rel in @($g.files)) { $p = Get-SafePath $c $dir $rel; if ($p -and (Test-Path -LiteralPath $p -PathType Leaf)) { Remove-Item -LiteralPath $p -Force }; for ($d = Split-Path $rel; $d; $d = Split-Path $d) { $dirs[$d] = 1 } }
        foreach ($d in @($dirs.Keys | Sort-Object Length -Descending)) { $p = Join-Path $dir $d; if ((Test-Path -LiteralPath $p) -and -not @(Get-ChildItem -LiteralPath $p -Force).Count) { Remove-Item -LiteralPath $p -Force } }
        if ($c.into -and (Test-Path -LiteralPath $dir) -and -not @(Get-ChildItem -LiteralPath $dir -Force).Count) { Remove-Item -LiteralPath $dir -Force }
        $g.by = ""; $g.files = @(); $g.version = ""; $g.folder = ""
    }
    $g.added = $false; Save-Settings
    if ($c.into -and $dir) { $h = Join-Path $dir "wuwa-data\hub.js"; if (Test-Path -LiteralPath $h) { Remove-Item -LiteralPath $h -Force } }   # its own page goes back to being on its own
}
function Test-Updatable($c, [string]$dir) { return $dir -and -not (Test-Path -LiteralPath (Join-Path $dir ".git")) -and ($c.into -or $mine[$c.id].by -eq "hub") }
function Update-Game($c) {
    $dir = Get-GameDir $c; if (-not (Test-Updatable $c $dir)) { throw "$($c.name) can't be updated from here." }
    $had = $c.rerun -and (Test-Path -LiteralPath (Join-Path $dir $c.page))
    Set-HubStatus "busy" "Downloading the new version..." $c.id; $g = $mine[$c.id]; $by = $g.by
    Install-Game $c $dir; if ($by -ne "hub") { $g.by = $by; $g.files = @() }; Save-Settings   # a copy you had yourself stays yours: Remove won't delete it
    if ($had) {   # its page is made by its own script, so that has to run once
        Set-HubStatus "busy" "Starting the new version..." $c.id
        Start-Process (Join-Path $PSHOME "powershell.exe") -WindowStyle Minimized -Wait -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File "{0}" {1}' -f (Join-Path $dir $c.main), $c.rerun)
    }
}
function Start-Game($c) {   # in a window of its own, the way its .bat would
    $dir = Get-GameDir $c; $b = $(if ($dir) { Join-Path $dir $c.start } else { "" }); if (-not $b -or -not (Test-Path -LiteralPath $b)) { throw "$($c.name) can't be found on this PC." }
    Start-Process -FilePath $b -WorkingDirectory $dir
}
# ---------------------------------------------------------------- the hub itself
# a file of the hub, checked: inside its folder, and not one it made here, not yours and not a game's
function Get-HubPath([string]$rel) {
    $rel = $rel -replace '/', '\'; if (-not $rel -or $rel -match '(^|\\)\.\.?(\\|$)|^\\|:' -or $rel -match '^(settings\.json|games\.js|status\.js|releases\.json|\.git.*)$|^(icons|old-versions|\.git)\\') { return "" }
    foreach ($c in $catalog) { if ($rel.StartsWith("$($c.folder)\", [StringComparison]::OrdinalIgnoreCase)) { return "" } }
    $full = [IO.Path]::GetFullPath((Join-Path $root $rel)); if (-not $full.StartsWith($root.TrimEnd("\") + "\", [StringComparison]::OrdinalIgnoreCase)) { return "" }
    return $full
}
# "" when this is the newest version already, or can't be updated from here (a folder with .git is where the hub is made)
function Get-HubUpdate([switch]$Now) {
    if (Test-Path -LiteralPath (Join-Path $root ".git")) { return "" }
    $r = Get-Release $hub -Now:$Now; if ($r -and (Test-Newer $r.version $hub.version)) { return $r.version }; return ""
}
# Puts the new version in place of this one. If anything goes wrong on the way, the old files come back.
function Update-Hub {
    Set-HubStatus "busy" "Looking for a new version..." "hub"
    $new = Get-HubUpdate -Now; if (-not $new) { return $false }
    $r = Get-Release $hub; if ($r.sha -notmatch '^[0-9a-fA-F]{64}$') { throw "The new version can't be checked, so it wasn't installed." }
    $tmp = Join-Path ([IO.Path]::GetTempPath()) ("hub-" + [guid]::NewGuid().ToString("N")); New-Item -ItemType Directory -Force $tmp | Out-Null
    try {
        Set-HubStatus "busy" "Downloading Gacha Hub $new..." "hub"
        $zip = Join-Path $tmp "hub.zip"
        try { Invoke-WebRequest -UseBasicParsing -Uri $r.url -OutFile $zip -TimeoutSec 300 -Headers @{ "User-Agent" = "Gacha-Hub" } } catch { throw "The download didn't finish. Check your internet and try again." }
        if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $r.sha) { throw "The download was damaged, so nothing was changed. Try again." }
        $ex = Join-Path $tmp "x"; Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory($zip, $ex)
        $src = @(@($ex) + @(Get-ChildItem -LiteralPath $ex -Directory | ForEach-Object { $_.FullName }) | Where-Object { (Test-Path -LiteralPath (Join-Path $_ "gacha-hub.ps1")) -and (Test-Path -LiteralPath (Join-Path $_ "hub.html")) -and (Test-Path -LiteralPath (Join-Path $_ "hub.json")) })[0]
        if (-not $src) { throw "The new version isn't complete, so nothing was changed." }
        $src = (Resolve-Path -LiteralPath $src).ProviderPath.TrimEnd("\"); $v = [string](Read-Json (Join-Path $src "hub.json")).version
        if ($v -ne $new) { throw "The new version isn't complete, so nothing was changed." }
        Set-HubStatus "busy" "Installing Gacha Hub $new..." "hub"
        $old = Join-Path $root "old-versions\hub"; if (Test-Path -LiteralPath $old) { Remove-Item -LiteralPath $old -Recurse -Force }
        $rels = @(Get-ChildItem -LiteralPath $src -Recurse -File | ForEach-Object { $_.FullName.Substring($src.Length + 1) } | Where-Object { Get-HubPath $_ })
        $gone = @($hub.files | ForEach-Object { ([string]$_) -replace '/', '\' } | Where-Object { $_ -and $rels -notcontains $_ -and (Get-HubPath $_) -and (Test-Path -LiteralPath (Get-HubPath $_) -PathType Leaf) })
        $was = @($rels | Where-Object { Test-Path -LiteralPath (Get-HubPath $_) }) + $gone
        foreach ($rel in $was) { $b = Join-Path $old $rel; New-Item -ItemType Directory -Force (Split-Path $b) | Out-Null; Copy-Item -LiteralPath (Get-HubPath $rel) -Destination $b -Force }
        try {
            foreach ($rel in $rels) { $to = Get-HubPath $rel; New-Item -ItemType Directory -Force (Split-Path $to) | Out-Null; Copy-Item -LiteralPath (Join-Path $src $rel) -Destination $to -Force }
            foreach ($rel in $gone) { Remove-Item -LiteralPath (Get-HubPath $rel) -Force }
        } catch {
            Write-Host $_.Exception.Message -ForegroundColor DarkGray
            foreach ($rel in $rels) { if ($was -notcontains $rel) { try { Remove-Item -LiteralPath (Get-HubPath $rel) -Force } catch { } } }
            foreach ($rel in $was) { try { Copy-Item -LiteralPath (Join-Path $old $rel) -Destination (Get-HubPath $rel) -Force } catch { } }   # the file that is in use was never changed
            throw "The new version couldn't be installed, so the old one was put back. Close other programs that use this folder and try again."
        }
    } finally { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
    # the rest is up to the new version
    $x = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", (Join-Path $root "gacha-hub.ps1"), "-Do", "finish"); if ($NoRegister) { $x += "-NoRegister" }
    & (Join-Path $PSHOME "powershell.exe") @x
    if ($LASTEXITCODE) { throw "Gacha Hub $new is installed, but didn't start right. Close this page and run Gacha Hub.bat." }
    return $true
}
# Run by the version before this one, right after it installed this one: also updates the games that come with the hub (packages\)
function Complete-HubUpdate {
    $bad = @(); Register-HubLink
    foreach ($c in @($catalog | Where-Object { -not $_.repo -and $mine[$_.id].added })) {
        $dir = Get-GameDir $c; $r = Get-Release $c
        if ($r -and (Test-Updatable $c $dir) -and (Test-Newer $r.version (Get-GameVersion $c $dir))) { try { Update-Game $c; if ($c.script) { [void](Invoke-GameScript $c) } } catch { $bad += "$($c.name): $($_.Exception.Message)" } }
    }
    Write-Links
    Set-HubStatus "done" ("Gacha Hub updated to $($hub.version)" + $(if ($bad.Count) { ". " + ($bad -join " ") } else { "" })) "hub"
}

# A game that brings its own update script: loaded on its own, so nothing in it can get in the way of another game's
function Invoke-GameScript($c, [switch]$New, [switch]$Ask) {
    $dir = Get-GameDir $c; if (-not $dir) { return $null }; $f = Join-Path $dir $c.script; if (-not (Test-Path -LiteralPath $f)) { return $null }
    return @(& { . $f; $x = @{ NewLink = $New; Ask = $Ask; Link = $Link }; if ($Import -and (Get-Command Invoke-GameUpdate).Parameters.ContainsKey("Import")) { $x.Import = $Import }; Invoke-GameUpdate @x } | Where-Object { $_ -is [hashtable] })[-1]
}

# ---------------------------------------------------------------- what the pages read
# The games' own icons, saved in icons\ and looked at again once a week: the one of the game on this PC (read out of its program
# file, which is not started), else the App Store's.
function Get-GameIcons {
    $dir = Join-Path $root "icons"; New-Item -ItemType Directory -Force $dir | Out-Null; $out = @{}
    foreach ($g in $catalog) {
        $png = Join-Path $dir "$($g.id).png"; $have = Test-Path -LiteralPath $png
        if (-not $have -or (Get-Item -LiteralPath $png).LastWriteTime -lt (Get-Date).AddDays(-7)) {
            try { if (-not (Save-PcIcon $g.name $png)) { Save-StoreIcon $g.bundle $png } } catch { }
        }
        if (Test-Path -LiteralPath $png) { $out[$g.id] = "icons/$($g.id).png" }
    }
    return $out
}
function Save-PcIcon([string]$name, [string]$png) {
    $sh = New-Object -ComObject WScript.Shell; $exe = ""
    foreach ($d in "Desktop", "CommonDesktopDirectory", "Programs", "CommonPrograms") {
        $p = [Environment]::GetFolderPath($d); if (-not $p -or $exe) { continue }
        foreach ($l in @(Get-ChildItem -LiteralPath $p -Recurse -Depth 2 -Filter "$name*.lnk" -ErrorAction SilentlyContinue)) {
            $s = $sh.CreateShortcut($l.FullName); $i = ([string]$s.IconLocation -replace ',-?\d+$', '')
            foreach ($c in $i, [string]$s.TargetPath) { if (-not $exe -and $c -match '\.(exe|ico)$' -and (Test-Path -LiteralPath $c)) { $exe = $c } }
        }
    }
    if (-not $exe) { return $false }
    Add-Type -AssemblyName System.Drawing
    if (-not ("HubIcon" -as [type])) { Add-Type -Namespace "" -Name HubIcon -MemberDefinition '[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern uint PrivateExtractIcons(string f, int i, int w, int h, IntPtr[] p, uint[] id, uint n, uint fl); [DllImport("user32.dll")] public static extern bool DestroyIcon(IntPtr h);' }
    $h = New-Object IntPtr[] 1; $id = New-Object uint32[] 1
    if ([HubIcon]::PrivateExtractIcons($exe, 0, 256, 256, $h, $id, 1, 0) -ne 1 -or $h[0] -eq [IntPtr]::Zero) { return $false }
    try { $ic = [Drawing.Icon]::FromHandle($h[0]); $b = $ic.ToBitmap(); Save-Small $b $png; $b.Dispose() } finally { [void][HubIcon]::DestroyIcon($h[0]) }
    return $true
}
function Save-StoreIcon([string]$bundle, [string]$png) {
    $r = Invoke-RestMethod -UseBasicParsing -Uri "https://itunes.apple.com/lookup?bundleId=$bundle&country=us" -TimeoutSec 20
    $u = [string]@($r.results)[0].artworkUrl512; if ($u -notmatch '^https://[a-z0-9\-]+\.mzstatic\.com/') { return }
    Add-Type -AssemblyName System.Drawing
    $wc = New-Object Net.WebClient; $ms = New-Object IO.MemoryStream(, $wc.DownloadData($u)); $b = New-Object Drawing.Bitmap $ms
    try { Save-Small $b $png } finally { $b.Dispose(); $ms.Dispose() }
}
function Save-Small($img, [string]$png) {   # sharp enough for the Games page
    $o = New-Object Drawing.Bitmap 256, 256; $g = [Drawing.Graphics]::FromImage($o)
    $g.InterpolationMode = "HighQualityBicubic"; $g.PixelOffsetMode = "HighQuality"; $g.DrawImage($img, 0, 0, 256, 256); $g.Dispose()
    $o.Save($png, [Drawing.Imaging.ImageFormat]::Png); $o.Dispose()
}
function Get-Rel([string]$from, [string]$to) { return ([uri]($from.TrimEnd("\") + "\")).MakeRelativeUri([uri]$to).ToString() }
function Write-Links {
    $ic = @{}; try { $ic = Get-GameIcons } catch { }
    $list = @(); $all = @()
    foreach ($c in $catalog) {
        $g = $mine[$c.id]; $dir = Get-GameDir $c; $r = $null; try { $r = Get-Release $c } catch { }
        $page = $(if ($dir) { Join-Path $dir ($c.page -replace '/', '\') } else { "" }); $ready = $page -and (Test-Path -LiteralPath $page)
        $ver = $(if ($dir) { Get-GameVersion $c $dir } else { "" }); $new = ""
        if ($g.added -and $ver -and $r -and (Test-Updatable $c $dir) -and (Test-Newer $r.version $ver)) { $new = $r.version }
        $all += [ordered]@{ id = $c.id; name = $c.name; maker = $c.maker; app = $c.app; icon = [string]$ic[$c.id]; added = [bool]($g.added -and $dir); here = [bool]$dir; ready = [bool]$ready; version = $ver; update = $new; size = $(if ($r) { $r.size + [long]$c.extra } else { 0 }); can = [bool]($dir -or $r) }
        if ($g.added -and $dir) {
            $list += [ordered]@{ id = $c.id; name = $c.name; app = $c.app; icon = [string]$ic[$c.id]; update = $new; reader = $c.reader
                url = $(if ($ready) { Get-Rel $root $page } else { "" }); data = $(if ($ready) { Get-Rel $root (Join-Path $dir ($c.data -replace '/', '\')) } else { "" }) }
        }
    }
    $up = ""; try { $up = Get-HubUpdate } catch { }
    Write-Text (Join-Path $root "games.js") ("window.GACHA_HUB=" + ([ordered]@{ version = $hub.version; update = $up; repo = $hub.repo } | ConvertTo-Json -Compress) + ";window.GACHA_GAMES=" + (ConvertTo-Json -InputObject @($list) -Depth 4 -Compress) + ";window.GACHA_ALL=" + (ConvertTo-Json -InputObject @($all) -Depth 4 -Compress) + ";")
    $w = @($list | Where-Object { $_.id -eq "wuwa" -and $_.url })[0]
    if ($w) {   # tells the WuWa app the hub is here, so its name at the top turns into a game switcher
        $wd = Join-Path (Get-GameDir @($catalog | Where-Object { $_.id -eq "wuwa" })[0]) "wuwa-data"
        $o = [ordered]@{ hub = (Get-Rel $wd (Join-Path $root "hub.html")); games = @($list | Where-Object { $_.url } | ForEach-Object { [ordered]@{ id = $_.id; name = $_.name; icon = $(if ($_.icon) { Get-Rel $wd (Join-Path $root ($_.icon -replace '/', '\')) } else { "" }); url = $(if ($_.id -eq "wuwa") { "" } else { Get-Rel $wd (Join-Path $root ($_.url -replace '/', '\')) }) } }) }
        Write-Text (Join-Path $wd "hub.js") ("window.__gachaHub&&__gachaHub(" + ($o | ConvertTo-Json -Depth 4 -Compress) + ");")
    }
}
# how far a button on the Games page has got; the page looks at this file while it waits
function Set-HubStatus([string]$state, [string]$msg, [string]$id = "") {
    Write-Host $msg -ForegroundColor $(if ($state -eq "error") { "Yellow" } else { "Cyan" })
    Write-Text (Join-Path $root "status.js") ("window.__hubStatus&&__hubStatus(" + ([ordered]@{ state = $state; msg = $msg; id = $id; at = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() } | ConvertTo-Json -Compress) + ");")
}
# what a game's script is doing: in the window, and on the page when its Update pulls button started this
function Set-Step([string]$msg) { if ($Do -eq "pulls") { Set-HubStatus "busy" $msg $Page } else { Write-Host $msg -ForegroundColor Cyan } }
# The buttons are gachahub: links. Registered for the current Windows user only (no admin needed), and again if the folder moves.
# hub-link.ps1 takes nothing but the link and refuses all it doesn't know.
function Register-HubLink {
    if ($NoRegister) { return }
    try {
        $k = "HKCU:\Software\Classes\gachahub"; $cmd = '"' + (Join-Path $PSHOME "powershell.exe") + '" -NoProfile -ExecutionPolicy Bypass -WindowStyle Minimized -File "' + (Join-Path $root "hub-link.ps1") + '" "%1"'
        if ((Get-ItemProperty -LiteralPath "$k\shell\open\command" -ErrorAction SilentlyContinue).'(default)' -eq $cmd) { return }
        New-Item -Path "$k\shell\open\command" -Force | Out-Null; Set-Item -LiteralPath $k -Value "URL:Gacha Hub"
        New-ItemProperty -LiteralPath $k -Name "URL Protocol" -Value "" -Force | Out-Null; Set-Item -LiteralPath "$k\shell\open\command" -Value $cmd
    } catch { Write-Host "Couldn't set up the Games page's buttons ($($_.Exception.Message))." -ForegroundColor Yellow }
}

# ---------------------------------------------------------------- run
try { Read-Settings } catch { if ($Do) { Set-HubStatus "error" $_.Exception.Message; exit 1 }; throw }
if ($Do -eq "finish") { try { Complete-HubUpdate; exit 0 } catch { Write-Host $_.Exception.Message -ForegroundColor Yellow; exit 1 } }
if ($Do) {
    $lock = New-Object Threading.Mutex($false, "GachaHub"); $mineNow = $false; try { $mineNow = $lock.WaitOne(0) } catch [Threading.AbandonedMutexException] { $mineNow = $true }
    if (-not $mineNow) { exit 0 }   # a click while another one is still being done
    try {
        $ids = @($Games -split ',' | Where-Object { $_ })
        if ($Do -eq "update" -and $ids -contains "hub") {
            if (-not (Update-Hub)) { Write-Links; Set-HubStatus "done" "You have the newest version of Gacha Hub ($($hub.version))" "hub" }
            exit 0
        }
        $L = @($catalog | Where-Object { $ids -contains $_.id }); $ok = @(); $bad = @()
        if (-not $L.Count) { Set-HubStatus "error" "That game isn't in this version of Gacha Hub."; exit 1 }
        if ($Do -eq "pulls") {   # one tracker; its page reloads when this is done and says what data.js says
            $c = $L[0]; if (-not $c.script) { Set-HubStatus "error" "$($c.name) updates its pulls in its own app."; exit 1 }
            $Page = $c.folder; Set-Step "Starting..."; $res = Invoke-GameScript $c; if (-not $res) { throw "$($c.name) can't be found on this PC." }
            Write-Links; Set-HubStatus $(if ($res.state -in "nolink", "expired", "nogame") { "link" } else { "done" }) $res.msg $Page
            exit 0
        }
        foreach ($c in $L) {
            try { switch ($Do) { "add" { Add-Game $c } "remove" { Remove-Game $c } "update" { Update-Game $c } "start" { Start-Game $c } }; $ok += $c.name } catch { $bad += $_.Exception.Message; Write-Host $_.ScriptStackTrace -ForegroundColor DarkGray }
        }
        Write-Links
        $names = $ok -join " and "
        if ($bad.Count) { Set-HubStatus "error" ($bad -join " ") }
        else { Set-HubStatus "done" $(switch ($Do) { "add" { "$names added" } "remove" { "$names removed. Your pulls are kept." } "update" { "$names updated" } "start" { "$names is starting" } }) }
    } catch { Set-HubStatus "error" $_.Exception.Message; exit 1 } finally { $lock.ReleaseMutex() }
    exit 0
}
Register-HubLink
$one = @($catalog | Where-Object { $_.script -and $_.folder -eq $Page })[0]
if ($one -and -not $mine[$one.id].added -and (Get-GameDir $one)) { $mine[$one.id].added = $true; if (-not $mine[$one.id].by) { $mine[$one.id].by = "found" } }   # started from its own .bat
foreach ($c in @($catalog | Where-Object { $_.script -and $mine[$_.id].added -and (-not $one -or $_.id -eq $one.id) })) {
    $res = Invoke-GameScript $c -New:$NewLink -Ask:(-not $NoOpen)
    if ($res -and $res.msg) { Write-Host "$($c.name): $($res.msg)" -ForegroundColor $(if ($res.state -eq "ok") { "Green" } else { "Yellow" }) }
}
Save-Settings
Write-Links
if (-not $NoOpen) { $p = $(if ($one) { Join-Path $root ($one.page -replace '/', '\') } else { "" }); Start-Process $(if ($p -and (Test-Path -LiteralPath $p)) { $p } else { Join-Path $root "hub.html" }) }
