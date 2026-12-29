# Silver Palace: reads your pulls and gets the pictures. gacha-hub.ps1 loads this file and calls Invoke-GameUpdate; it also
# brings $root, Write-Text, Read-Json, Set-Step, Show-Page and Read-Answer. Your data stays in silver-palace\data on this PC. The banner keys are only ever sent
# to the game's own server.
$spDir = Join-Path $root "silver-palace"
$dataDir = Join-Path $spDir "data"
$artDir = Join-Path $dataDir "art"
New-Item -ItemType Directory -Force $dataDir, $artDir | Out-Null

# ---------------------------------------------------------------- the link: from the clipboard, else the one from last time
$linkFile = Join-Path $dataDir "link.dat"
# uid=..&world=..&region=..&host=..&pool_2001=<key>&... ; only the game's own gacha servers are accepted
function Read-Link([string]$text) {
    $m = [regex]::Match([string]$text, 'uid=(\d{5,15})&(?:(?!uid=)[A-Za-z0-9_.\-=&])+')
    if (-not $m.Success) { return $null }
    $out = @{ uid = $m.Groups[1].Value; host = ""; pools = [ordered]@{} }
    foreach ($part in $m.Value.Split("&")) {
        $kv = $part.Split("=", 2); if ($kv.Count -lt 2) { continue }
        if ($kv[0] -eq "host") { $out.host = $kv[1] }
        elseif ($kv[0] -match '^pool_(\d+)$') { $out.pools[$Matches[1]] = $kv[1] }
    }
    if ($out.host -notmatch '^[a-z0-9\-]+-gacha\.silverpalacegame\.com$' -or $out.pools.Count -eq 0) { return $null }
    $out.text = $m.Value
    return $out
}
# the keys are stored encrypted for your Windows account
function Save-Link([string]$text) { Write-Text $linkFile (ConvertFrom-SecureString (ConvertTo-SecureString $text -AsPlainText -Force)) }
function Get-SavedLink {
    if (-not (Test-Path -LiteralPath $linkFile)) { return $null }
    try { $s = ConvertTo-SecureString ([IO.File]::ReadAllText($linkFile).Trim()); return Read-Link ([Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))) } catch { return $null }
}

# ---------------------------------------------------------------- reading one banner's history, newest first, 5 a page
# returns @{ state = ok | expired | busy; name; list }. It stops once it is past the newest pull already saved.
function Get-Pool($link, [string]$id, [string]$newest) {
    $list = New-Object System.Collections.ArrayList; $name = ""; $cursor = ""; $page = 1
    while ($page -le 2000) {
        $url = "https://$($link.host)/server/index.php/gacha/get_list?page=$page&cursor=$([uri]::EscapeDataString($cursor))&t=$([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())"
        $j = $null
        foreach ($wait in 0, 3, 6, 12, 25) {   # the server says "network_busy" when asked too quickly
            if ($wait) { Start-Sleep -Seconds $wait }
            try { $j = Invoke-RestMethod -Uri $url -Headers @{ Authorization = "Bearer $($link.pools[$id])" } -TimeoutSec 25 } catch { $j = $null; if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -in 401, 403) { return @{ state = "expired" } } }
            if ($j -and ($j.code -eq 0 -or $j.desc -ne "network_busy")) { break }
        }
        if (-not $j -or $j.desc -eq "network_busy") { return @{ state = "busy" } }
        if ($j.code -ne 0) { return @{ state = "expired"; why = [string]$j.desc } }
        $rows = @($j.data.log_data)
        foreach ($r in $rows) { if ($r) { $name = [string]$r.pool_type_name; [void]$list.Add([pscustomobject][ordered]@{ t = [string]$r.date; n = [string]$r.item_name; k = [string]$r.item_type_name; l = [int]$r.level }) } }
        $cursor = [string]$j.data.next_cursor
        if ($rows.Count -eq 0 -or -not $cursor) { break }
        if ($newest -and [string]::CompareOrdinal($list[$list.Count - 1].t, $newest) -lt 0) { break }
        $page++; Start-Sleep -Milliseconds 350
    }
    $list.Reverse()
    return @{ state = "ok"; name = $name; list = $list }
}
# Rows have no id. Everything after the oldest fetched moment is replaced; at that moment itself, the fuller of the two wins
# (a page can end in the middle of a ten-pull). Older saved pulls stay, even when the game has dropped them.
function Merge-Pulls($saved, $fetched) {
    $out = New-Object System.Collections.ArrayList
    if ($fetched.Count -eq 0) { foreach ($x in $saved) { [void]$out.Add($x) }; return , $out }
    $t0 = $fetched[0].t
    $a = @($saved | Where-Object { $_.t -eq $t0 }); $b = @($fetched | Where-Object { $_.t -eq $t0 })
    foreach ($x in $saved) { if ([string]::CompareOrdinal($x.t, $t0) -lt 0) { [void]$out.Add($x) } }
    if ($a.Count -gt $b.Count) { foreach ($x in $a) { [void]$out.Add($x) } } else { foreach ($x in $b) { [void]$out.Add($x) } }
    foreach ($x in $fetched) { if ([string]::CompareOrdinal($x.t, $t0) -gt 0) { [void]$out.Add($x) } }
    return , $out
}

# Gets a new link from the running game with get-link.ps1 (see the top of that file for how). It runs in its own process,
# so its proxy settings can't reach this one. Returns the link's text, or "".
function Get-NewLink {
    Write-Host ""
    Write-Host "Before you start: Silver Palace is open and logged in, Revelation Records is closed, and any VPN is off." -ForegroundColor Yellow
    Write-Host "Windows will ask about a temporary certificate twice, to add it and to remove it: press Yes both times." -ForegroundColor Yellow
    Write-Host "Don't close this window before it finishes: it puts your settings back at the end." -ForegroundColor Yellow
    $out = Join-Path ([IO.Path]::GetTempPath()) ("sp-" + [Guid]::NewGuid().ToString("N") + ".txt")
    try {
        Start-Process powershell.exe -NoNewWindow -Wait -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File "{0}" -OutFile "{1}"' -f (Join-Path $spDir "get-link.ps1"), $out)
        if (Test-Path -LiteralPath $out) { return [IO.File]::ReadAllText($out) }
    } finally { Remove-Item -LiteralPath $out -Force -ErrorAction SilentlyContinue; Clear-Leftovers }
    return ""
}
# If the window was closed half way, the capture couldn't tidy up after itself: undo what it left behind
function Clear-Leftovers {
    $key = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings"
    try { if ((Get-ItemProperty $key).AutoConfigURL -match '^http://127\.0\.0\.1:\d+/sp\.pac') { Remove-ItemProperty $key -Name AutoConfigURL; Write-Host "Removed a leftover proxy setting." } } catch { }
    foreach ($st in "My", "Root", "CA") {   # CA: Windows files a harmless copy there by itself
        foreach ($c in @(Get-ChildItem "Cert:\CurrentUser\$st" -ErrorAction SilentlyContinue | Where-Object { $_.FriendlyName -eq "TrackMyPulls Silver Palace Temp" -or $_.Subject -eq "CN=TrackMyPulls Silver Palace Temp CA" })) {
            if ($st -ne "CA") { Write-Host "Removing a leftover temporary certificate. If Windows asks, press Yes." }
            try { if ($st -eq "My") { Remove-Item $c.PSPath -DeleteKey } else { Remove-Item $c.PSPath } } catch { }
        }
    }
}

# $given: a link's text that was just captured
function Update-SilverPalace([string]$given = "") {
    $clip = $null
    if ($given) { $clip = Read-Link $given } elseif ($Link) { $clip = Read-Link $Link } else { try { $clip = Read-Link (Get-Clipboard -Raw) } catch { } }
    $kept = Get-SavedLink
    $lk = $clip; if (-not $lk) { $lk = $kept }
    if (-not $lk) { return @{ state = "nolink"; msg = "There's no Silver Palace link yet, so there's nothing to update." } }
    # a new link may cover only some banners, and one on the clipboard may be older than the saved one: keep both to try
    $keys = [ordered]@{}; foreach ($id in $lk.pools.Keys) { $keys[$id] = @($lk.pools[$id]) }
    if ($clip -and $kept -and $kept.uid -eq $lk.uid -and $kept.host -eq $lk.host) { foreach ($id in $kept.pools.Keys) { if (-not $keys.Contains($id)) { $keys[$id] = @($kept.pools[$id]) } elseif ($keys[$id] -notcontains $kept.pools[$id]) { $keys[$id] = @($keys[$id]) + $kept.pools[$id] } } }
    $file = Join-Path $dataDir "$($lk.uid).json"
    $old = Read-Json $file
    if (-not $old -and (Test-Path -LiteralPath $file)) { return @{ state = "error"; msg = "Your saved pulls could not be read, so nothing was changed." } }
    Set-Step "Reading your Silver Palace pulls..."
    $pools = [ordered]@{}; $new = 0; $bad = @()
    if ($old) { foreach ($p in $old.pools.PSObject.Properties) { $pools[$p.Name] = [ordered]@{ name = [string]$p.Value.name; records = @($p.Value.records) } } }
    $good = [ordered]@{}
    foreach ($id in @($keys.Keys)) {
        $have = @(); if ($pools.Contains($id)) { $have = @($pools[$id].records) }
        $newest = ""; if ($have.Count) { $newest = $have[$have.Count - 1].t }
        foreach ($k in $keys[$id]) { $lk.pools[$id] = $k; $r = Get-Pool $lk $id $newest; if ($r.state -ne "expired") { break } }
        if ($r.state -ne "expired") { $good[$id] = $lk.pools[$id] }
        if ($r.state -ne "ok") { $bad += $r.state; Write-Host ("  {0}: {1}" -f $id, $r.state) -ForegroundColor Yellow; continue }
        Show-Page   # the link works, so there is nothing to ask
        $m = Merge-Pulls $have $r.list
        $new += [Math]::Max(0, $m.Count - $have.Count)
        $nm = $r.name; if (-not $nm -and $pools.Contains($id)) { $nm = $pools[$id].name }
        $pools[$id] = [ordered]@{ name = $nm; records = @($m.ToArray()) }
        Write-Host ("  {0,-26} {1} pulls" -f $(if ($nm) { $nm } else { "Banner $id" }), $m.Count)
    }
    if ($bad.Count -lt $keys.Count) {
        $at = (Get-Date).ToString("yyyy-MM-dd HH:mm")
        if ($bad.Count -and $old) { $at = [string]$old.updated }
        if (Test-Path -LiteralPath $file) { Copy-Item -LiteralPath $file -Destination "$file.bak" -Force }
        Write-Text $file ([ordered]@{ uid = $lk.uid; updated = $at; pools = $pools } | ConvertTo-Json -Depth 6 -Compress)
        Write-Text (Join-Path $dataDir "current.txt") $lk.uid
        if ($clip) { Save-Link ("uid=$($lk.uid)&host=$($lk.host)" + (($good.Keys | ForEach-Object { "&pool_$_=$($good[$_])" }) -join "")) }
    }
    if ($bad -contains "expired") { return @{ state = "expired"; msg = $(if ($bad.Count -lt $keys.Count) { "Some banners weren't updated: their part of the link has expired." } else { "Your link has expired. Your saved pulls are safe." }) } }
    if ($bad.Count) { return @{ state = "busy"; msg = "The game's server was busy, so some banners weren't updated. Try again in a minute." } }
    return @{ state = "ok"; msg = $(if ($new -eq 1) { "1 new pull" } elseif ($new) { "$new new pulls" } else { "Up to date" }) }
}

# ---------------------------------------------------------------- pictures, from the wiki: downloaded once, kept on this PC
$people = "Munin", "Hugin", "Cinderella", "Red Rose", "Cynthia II", "Gratia", "Rex", "Tinsley", "Morgane", "Alf", "Argos", "Bentham", "Captain Kaboom", "Cordelia", "Feys", "Firtho", "Grimm", "Gucia", "Lorin", "Skink", "Susan"
# the 4 and 5-star Motives (like MOTIVES in silver-palace.js)
$motives = "Burning Stone", "Daydream", "Chivalry", "Ordinance", "Unrecognized Gear", "Love and Death", "Office", "Duplicity", "Heart Rate", "Curiosity", "Formalism", "Ivory Tower", "Flashbulb", "Would-Be Adult", "Silent Rain", "Scaled Sojourner", "Adolescence", "Clever Tricks", "Wild Ones", "Withering Violets", "Prosperity", "Fine Stitches", "Hatching Fledgling", "Rite of Awakening", "Primordial Mother", "Mechanical Creations", "Festival Drinks", "Conjuring", "Buried Coffin", "Hunting Eye"
function Get-Key([string]$n) { return ($n.ToLowerInvariant() -replace '[^a-z0-9]', '') }
function Update-Art($pools) {
    $chars = New-Object System.Collections.Generic.HashSet[string]; $mot = New-Object System.Collections.Generic.HashSet[string]
    foreach ($p in $people) { [void]$chars.Add($p) }
    foreach ($p in $motives) { [void]$mot.Add("The $p Mystery") }
    foreach ($id in $pools.Keys) { foreach ($r in $pools[$id].records) { if ($r.k -eq "Character") { [void]$chars.Add($r.n) } elseif ($r.l -gt 0) { [void]$mot.Add($r.n) } } }
    $triedFile = Join-Path $artDir "tried.json"; $tried = Read-Json $triedFile; $today = (Get-Date).ToString("yyyy-MM-dd")
    $need = @()
    foreach ($c in $chars) { $k = Get-Key $c; foreach ($kind in "face", "card", "pose") { if (-not (Test-Path -LiteralPath (Join-Path $artDir "$kind-$k.png"))) { $need += , @($kind, $c, $k) } } }
    foreach ($c in $mot) { $k = Get-Key $c; if (-not (Test-Path -LiteralPath (Join-Path $artDir "motive-$k.png"))) { $need += , @("motive", $c, $k) } }
    $names = ($need | ForEach-Object { $_[0] + $_[2] }) -join ","
    if (-not $need.Count -or ($tried -and $tried.at -eq $today -and $tried.names -eq $names)) { return }   # what the wiki doesn't have is looked for once a day
    Set-Step "Getting $($need.Count) pictures..."
    $imgs = @{}; $cont = ""; $n = 0
    for ($i = 0; $i -lt 20; $i++) {
        $j = Invoke-RestMethod -Uri ("https://silverpalace.fandom.com/api.php?action=query&list=allimages&ailimit=500&aiprop=url&format=json" + $cont) -TimeoutSec 25
        foreach ($x in $j.query.allimages) { $imgs[[string]$x.name] = [string]$x.url }
        if (-not $j.continue) { break }; $cont = "&aicontinue=" + [uri]::EscapeDataString([string]$j.continue.aicontinue)
    }
    foreach ($w in $need) {
        $n++; if ($n % 10 -eq 0) { Set-Step "Pictures: $n of $($need.Count)" }
        $u = $w[1] -replace ' ', '_'
        $cand = switch ($w[0]) {
            "face" { "${u}_(Character_Avatar).png" }
            "card" { "${u}_(Updated_Character_Card).jpg"; "${u}_(Character_Card).jpg"; "${u}_Character_Card.jpg"; "${u}_Character_Card.png"; "${u}_(Character_Card.jpg" }
            "pose" { "${u}_In-game.png"; "${u}_(In_Game).png"; "${u}_In_Game.png" }
            "motive" { "Motive_${u}_Icon.png"; "Motive_${u}_Artwork.png"; "Motive_${u}.png" }
        }
        $hit = @($cand | Where-Object { $imgs.ContainsKey($_) }) | Select-Object -First 1
        if (-not $hit) { continue }
        $src = $imgs[$hit]; $size = if ($w[0] -eq "face") { "" } else { "/scale-to-width-down/420" }
        if ($src -notmatch '^https://static\.wikia\.nocookie\.net/silverpalace/') { continue }
        $src = ($src -replace '\?', "$size`?") + "&format=original"
        try { $out = Join-Path $artDir "$($w[0])-$($w[2]).png"; Invoke-WebRequest -UseBasicParsing -Uri $src -OutFile "$out.tmp" -TimeoutSec 30; if ((Get-Item -LiteralPath "$out.tmp").Length -gt 500) { Move-Item -LiteralPath "$out.tmp" -Destination $out -Force } } catch { }
        Remove-Item -LiteralPath (Join-Path $artDir "$($w[0])-$($w[2]).png.tmp") -ErrorAction SilentlyContinue
    }
    Write-Text $triedFile (@{ at = $today; names = $names } | ConvertTo-Json -Compress)
}

# ---------------------------------------------------------------- the look: pictures and fonts from the game's official site, downloaded
# once and kept on this PC (they're the game's own, so they don't come with the tracker). look\look.css puts them on the page.
$lookDir = Join-Path $dataDir "look"
$lookSite = "https://silverpalace.elementagames.com"
# our name; its name on the site, with the code the site gives every version of a file; width and height
$lookFiles = @(
    @("letter.jpg", "_nuxt/detail_bg.C9G8luFi.jpg", 2560, 2362), @("magnifier.png", "_nuxt/detail_ele1.BO37iL7G.png", 545, 1563), @("typewriter.png", "_nuxt/detail_ele2.CnO5pcTi.png", 798, 370),
    @("edge.png", "_nuxt/detail_ele3.CdIcC4ZR.png", 112, 1416), @("night.jpg", "_nuxt/char_bg.C_73WKtR.jpg", 2560, 1392), @("board.png", "_nuxt/char_back.VAWs2PDN.png", 1221, 680),
    @("leaf-button.png", "_nuxt/btn_camp2.Cxf64rpW.png", 311, 71), @("ink-button.png", "_nuxt/btn_blue.BwF0e0Og.png", 311, 71), @("seal-blue.png", "_nuxt/detail_btn_close.nhxBiMR0.png", 121, 121),
    @("seal-gold.png", "_nuxt/camp_btn_close.DyVe57z7.png", 121, 121), @("leaf.png", "_nuxt/feature_info_bg_hover.CFcIQiaQ.png", 1149, 54), @("leaf-text.jpg", "_nuxt/text_clip_bg.DuU8utWy.jpg", 740, 118),
    @("flourish.png", "_nuxt/news_title_eles2.Bus7s6_o.png", 896, 168), @("crest.png", "_nuxt/camp_tab_logo5.BDj2Tfym.png", 167, 167), @("logo.svg", "_nuxt/en-us.J3q3qYlr.svg", 0, 0),
    @("serif.woff2", "font/en/subset/songSemi.woff2", 0, 0), @("serif-bold.woff2", "font/en/subset/song.woff2", 0, 0), @("sans.ttf", "font/en/SourceHanSansEN-Medium.ttf", 0, 0), @("sans-bold.ttf", "font/en/SourceHanSansEN-Bold.ttf", 0, 0))
# these two are made here out of the site's pictures
$lookMade = @(
    @("paper.png", @(, @("_nuxt/news_banner_paper1.YzM_CYmI.png", 1016, 705))),
    @("dark-card.png", @(@("_nuxt/camp_card_bg.BaQlEtJ5.png", 545, 1392), @("_nuxt/camp_card_bg_hover.CVdRmSay.png", 546, 1392))))

function Get-LookSize([string]$file) { $i = [Drawing.Image]::FromFile($file); try { return @($i.Width, $i.Height) } finally { $i.Dispose() } }
# one file into $out; $false when it isn't there or isn't what its name says
function Get-LookFile([string]$path, [string]$out) {
    if ($script:lookOff) { return $false }
    $tmp = "$out.tmp"
    try {
        Invoke-WebRequest -UseBasicParsing -Uri "$lookSite/$path" -OutFile $tmp -TimeoutSec 40
        $b = [IO.File]::ReadAllBytes($tmp); if ($b.Length -lt 200 -or $b.Length -gt 6MB) { return $false }
        $h = [BitConverter]::ToString($b, 0, 4)
        $ok = switch ([IO.Path]::GetExtension($path)) { ".png" { $h -eq "89-50-4E-47" } ".jpg" { $h -like "FF-D8-FF*" } ".woff2" { $h -eq "77-4F-46-32" } ".ttf" { $h -in "00-01-00-00", "4F-54-54-4F" } ".svg" { [Text.Encoding]::UTF8.GetString($b, 0, [Math]::Min(400, $b.Length)) -match '<svg' } }
        if (-not $ok) { return $false }
        Move-Item -LiteralPath $tmp -Destination $out -Force; return $true
    } catch { if ($_.Exception -is [Net.WebException] -and -not $_.Exception.Response) { $script:lookOff = $true }; return $false   # no answer at all: no internet, so stop asking
    } finally { Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue }
}
# The site was updated and its files got new codes: read the names out of its own pages and scripts. { name without code -> names }
function Get-LookNames {
    $names = @{}; $seen = @{}; $wc = New-Object Net.WebClient; $wc.Encoding = [Text.Encoding]::UTF8
    try {
        $next = @([regex]::Matches($wc.DownloadString("$lookSite/en-us/"), '_nuxt/([\w.\-]+\.(?:js|css))') | ForEach-Object { $_.Groups[1].Value })
        for ($d = 0; $d -lt 3; $d++) {
            $more = @{}
            foreach ($f in $next) {
                if ($f -match 'legacy' -or $seen[$f] -or $seen.Count -ge 220) { continue }; $seen[$f] = 1
                try { $t = $wc.DownloadString("$lookSite/_nuxt/$f") } catch { continue }
                foreach ($m in [regex]::Matches($t, '(?<![\w\-])([\w\-]+)\.([\w\-]{8})\.(png|jpg|svg)')) { $k = $m.Groups[1].Value + "." + $m.Groups[3].Value; if (-not $names[$k]) { $names[$k] = @{} }; $names[$k][$m.Value] = 1 }
                foreach ($m in [regex]::Matches($t, '(?<![\w\-])(?:[\w\-]+\.)?[\w\-]{8}\.(?:js|css)(?![\w])')) { $more[$m.Value] = 1 }
            }
            $next = @($more.Keys)
        }
    } catch { } finally { $wc.Dispose() }
    return $names
}
# $w: name on the site, width, height. Of several files with that name, the one closest in width and height
function Get-LookOne($w, [string]$out) {
    if (Get-LookFile $w[0] $out) { return $true }
    if ($script:lookOff -or $w[0] -notmatch '^_nuxt/(.+)\.[\w\-]{8}\.(\w+)$') { return $false }
    $k = $Matches[1] + "." + $Matches[2]
    if (-not $script:lookNames) { Write-Host "  The site has changed, looking for its pictures..."; $script:lookNames = Get-LookNames }
    $best = -1; $n = 0
    foreach ($f in @($script:lookNames[$k].Keys)) {
        $try = "$out.$n"; $n++; if (-not $f -or -not (Get-LookFile "_nuxt/$f" $try)) { continue }
        $off = 0; if ($w[1]) { $s = Get-LookSize $try; $off = [Math]::Abs($s[0] - $w[1]) + [Math]::Abs($s[1] - $w[2]) }; $off += (Get-Item -LiteralPath $try).Length / 1GB   # same size: the smaller file
        if ($best -lt 0 -or $off -lt $best) { $best = $off; Move-Item -LiteralPath $try -Destination $out -Force } else { Remove-Item -LiteralPath $try }
    }
    return $best -ge 0
}
# a picture drawn again with its colours multiplied and moved
function Copy-Toned($img, [single]$mul, [single]$add) {
    $o = New-Object Drawing.Bitmap $img.Width, $img.Height, ([Drawing.Imaging.PixelFormat]::Format32bppArgb); $g = [Drawing.Graphics]::FromImage($o)
    $m = New-Object Drawing.Imaging.ColorMatrix; $m.Matrix00 = $m.Matrix11 = $m.Matrix22 = $mul; $m.Matrix40 = $m.Matrix41 = $m.Matrix42 = $add
    $a = New-Object Drawing.Imaging.ImageAttributes; $a.SetColorMatrix($m)
    $g.DrawImage($img, (New-Object Drawing.Rectangle 0, 0, $img.Width, $img.Height), 0, 0, $img.Width, $img.Height, [Drawing.GraphicsUnit]::Pixel, $a); $g.Dispose(); $a.Dispose(); return $o
}
# a sheet of paper with four clean edges: the lower half of the site's torn sheet, and the same half upside down above it
function New-LookPaper([string]$src, [string]$out) {
    $i = New-Object Drawing.Bitmap $src; $e = 9; $w = $i.Width - 2 * $e; $h = [int][Math]::Floor($i.Height / 2) - $e; $top = $i.Height - $h - $e
    $half = $i.Clone((New-Object Drawing.Rectangle $e, $top, $w, $h), [Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $o = New-Object Drawing.Bitmap $w, (2 * $h), ([Drawing.Imaging.PixelFormat]::Format32bppArgb); $g = [Drawing.Graphics]::FromImage($o)
    $g.DrawImage($half, (New-Object Drawing.Rectangle 0, $h, $w, $h)); $half.RotateFlip("RotateNoneFlipY"); $g.DrawImage($half, (New-Object Drawing.Rectangle 0, 0, $w, $h)); $g.Dispose()
    $a = Copy-Toned $o 1.2 0; $b = Copy-Toned $a .93 .035; $b.Save($out, [Drawing.Imaging.ImageFormat]::Png)
    foreach ($x in $i, $half, $o, $a, $b) { $x.Dispose() }
}
# the site's dark card, with the gold shine it gets under the mouse on the upper part only
function New-LookCard([string]$src, [string]$shine, [string]$out) {
    $n = New-Object Drawing.Bitmap $src; $v = New-Object Drawing.Bitmap $shine; $w = $n.Width; $h = $n.Height
    $o = New-Object Drawing.Bitmap $w, $h, ([Drawing.Imaging.PixelFormat]::Format32bppArgb); $g = [Drawing.Graphics]::FromImage($o); $g.DrawImage($n, (New-Object Drawing.Rectangle 0, 0, $w, $h))
    for ($y = 0; $y -lt $h; $y += 2) {
        $p = $y / $h; $m = New-Object Drawing.Imaging.ColorMatrix; $m.Matrix33 = [single]$(if ($p -lt .35) { 1 } elseif ($p -gt .7) { .25 } else { 1 - .75 * ($p - .35) / .35 })
        $a = New-Object Drawing.Imaging.ImageAttributes; $a.SetColorMatrix($m); $k = [Math]::Min(2, $h - $y)
        if ($y + $k -le $v.Height) { $g.DrawImage($v, (New-Object Drawing.Rectangle 0, $y, $w, $k), 0, $y, [Math]::Min($w, $v.Width), $k, [Drawing.GraphicsUnit]::Pixel, $a) }; $a.Dispose()
    }
    $g.Dispose(); $o.Save($out, [Drawing.Imaging.ImageFormat]::Png); foreach ($x in $n, $v, $o) { $x.Dispose() }
}
# $true when everything is there. What can't be had is asked for again the next day; the page has a plain look until then
function Update-Look {
    $there = { param($x) Test-Path -LiteralPath (Join-Path $lookDir $x[0]) }
    $need = @($lookFiles | Where-Object { -not (& $there $_) }); $make = @($lookMade | Where-Object { -not (& $there $_) })
    if (-not $need.Count -and -not $make.Count) { return $true }
    New-Item -ItemType Directory -Force $lookDir | Out-Null
    $tried = Join-Path $lookDir "tried.txt"; $today = (Get-Date).ToString("yyyy-MM-dd")
    if ((Test-Path -LiteralPath $tried) -and ([IO.File]::ReadAllText($tried)).Trim() -eq $today) { return $false }
    Set-Step "Getting the look from the official site..."
    Add-Type -AssemblyName System.Drawing; $script:lookNames = $null; $script:lookOff = $false; $bad = 0; $old = $ProgressPreference; $ProgressPreference = "SilentlyContinue"
    foreach ($w in $need) { if (-not (Get-LookOne $w[1..3] (Join-Path $lookDir $w[0]))) { $bad++ } }
    foreach ($w in $make) {
        $parts = @(); $n = 0
        foreach ($p in $w[1]) { $t = Join-Path $lookDir "part$n.tmp.png"; $n++; if (Get-LookOne $p $t) { $parts += $t } }
        try { if ($parts.Count -ne $w[1].Count) { throw "missing" }; $out = Join-Path $lookDir $w[0]; if ($w[0] -eq "paper.png") { New-LookPaper $parts[0] $out } else { New-LookCard $parts[0] $parts[1] $out } } catch { $bad++ }
        foreach ($t in $parts) { Remove-Item -LiteralPath $t -ErrorAction SilentlyContinue }
    }
    $ProgressPreference = $old
    if ($script:lookOff) { Write-Host "  The official site can't be reached. Trying again next time." -ForegroundColor Yellow }
    elseif ($bad) { Write-Text $tried $today; Write-Host "  $bad of the pictures couldn't be downloaded. Trying again tomorrow." -ForegroundColor Yellow } else { Remove-Item -LiteralPath $tried -ErrorAction SilentlyContinue }
    return -not $bad
}

function Write-SilverData($res) {
    $look = $false; try { $look = [bool](Update-Look) } catch { Write-Host "Look: $($_.Exception.Message)" -ForegroundColor Yellow }
    $cur = ""; $cf = Join-Path $dataDir "current.txt"; if (Test-Path -LiteralPath $cf) { $cur = ([IO.File]::ReadAllText($cf)).Trim() }
    $acc = $null; if ($cur) { $acc = Read-Json (Join-Path $dataDir "$cur.json") }
    $pools = [ordered]@{}; $uid = ""; $upd = ""
    if ($acc) { $uid = $acc.uid; $upd = $acc.updated; foreach ($p in $acc.pools.PSObject.Properties) { $pools[$p.Name] = [ordered]@{ name = $p.Value.name; records = @($p.Value.records) } } }
    if ($acc) { try { Update-Art $pools } catch { Write-Host "Pictures: $($_.Exception.Message)" -ForegroundColor Yellow } }
    if (Get-Command Save-PicCopies -ErrorAction SilentlyContinue) { try { Save-PicCopies $dataDir "sp" @(foreach ($id in $pools.Keys) { foreach ($r in $pools[$id].records) { if ($r.l -ge 1) { $k = Get-Key $r.n; if ($r.k -eq "Character") { "face-$k"; "card-$k"; "pose-$k" } else { "motive-$k" } } } }) } catch { Write-Host "Pictures: $($_.Exception.Message)" -ForegroundColor Yellow } }   # for the share card
    $art = [ordered]@{}; foreach ($f in Get-ChildItem -LiteralPath $artDir -Filter "*.png") { $art[$f.BaseName] = "data/art/" + $f.Name }
    $o = [ordered]@{ uid = $uid; updated = $upd; ran = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); state = $res.state; msg = $res.msg; look = $look; pools = $pools; art = $art }
    Write-Text (Join-Path $dataDir "data.js") ("window.__sp(" + ($o | ConvertTo-Json -Depth 7 -Compress) + ");")
}

# $NewLink: get new keys from the game first. $Ask: a missing or old link may be asked for in the window.
function Invoke-GameUpdate([switch]$NewLink, [switch]$Ask, [string]$Link = "") {
    Clear-Leftovers
    try {
        if ($NewLink) { $res = @{ state = "nolink"; msg = "" } } else { $res = Update-SilverPalace }
        if ($res.state -in "nolink", "expired" -and ($NewLink -or ($Ask -and -not $shown))) {
            $go = $NewLink
            if (-not $go) { Write-Host $res.msg -ForegroundColor Yellow; $go = (Read-Answer "Get a new link from the game now? Type Y and press Enter, or just press Enter to skip") -match '^\s*y' }
            if ($go) { $t = Get-NewLink; if ($t) { $res = Update-SilverPalace $t } else { $res = @{ state = "nolink"; msg = "No new link was found. Your saved pulls are unchanged." } } }
        }
    } catch { $res = @{ state = "error"; msg = "Something went wrong: $($_.Exception.Message)" } }
    Show-Page; Write-SilverData $res
    return $res
}
